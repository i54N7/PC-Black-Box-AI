//! Cooperative per-user instance guard for all builds using the same local archive.
//! Windows releases the exclusive file handle even after abnormal termination.
//! The persistent empty lock file is intentionally not removed.
use std::{
    fs::{self, File, OpenOptions},
    io,
    os::windows::fs::OpenOptionsExt,
    path::Path,
};

pub(crate) struct InstanceGuard {
    _handle: File,
}

impl InstanceGuard {
    pub(crate) fn acquire(data: &Path) -> io::Result<Self> {
        fs::create_dir_all(data)?;
        let handle = OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .share_mode(0)
            .open(data.join("desktop-instance.lock"))?;
        Ok(Self { _handle: handle })
    }
}

pub(crate) fn already_running(error: &io::Error) -> bool {
    // ERROR_SHARING_VIOLATION: another open handle denies sharing.
    error.raw_os_error() == Some(32)
}

#[link(name = "user32")]
unsafe extern "system" {
    fn MessageBoxW(hwnd: *mut core::ffi::c_void, text: *const u16,
                   caption: *const u16, flags: u32) -> i32;
}

pub(crate) fn notify(message: &str) {
    let text: Vec<u16> = message.encode_utf16().chain(std::iter::once(0)).collect();
    let title: Vec<u16> = "BBA — PC Black Box AI".encode_utf16().chain(std::iter::once(0)).collect();
    // Both buffers are NUL-terminated and valid for the synchronous call.
    unsafe { MessageBoxW(std::ptr::null_mut(), text.as_ptr(), title.as_ptr(), 0x40); }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn excludes_second_handle_and_allows_reopen_without_deleting_file() {
        let path = std::env::temp_dir().join(format!("bba-instance-test-{}-{}",
            std::process::id(), std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        let first = InstanceGuard::acquire(&path).unwrap();
        let second = InstanceGuard::acquire(&path);
        assert!(matches!(second, Err(ref e) if already_running(e)));
        drop(first);
        assert!(path.join("desktop-instance.lock").exists());
        let third = InstanceGuard::acquire(&path).unwrap();
        drop(third);
        fs::remove_dir_all(path).unwrap();
    }
}
