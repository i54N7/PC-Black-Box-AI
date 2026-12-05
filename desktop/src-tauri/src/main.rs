#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod engine;

use engine::{Engine, Request};
use serde_json::Value;
use std::sync::{Arc, Mutex};
use tauri::{
    menu::MenuBuilder, tray::TrayIconBuilder, Manager, State, WebviewWindowBuilder, WindowEvent,
};

type Recorder = Arc<Mutex<Option<Engine>>>;

#[tauri::command]
async fn recorder(state: State<'_, Recorder>, request: Request) -> Result<Value, &'static str> {
    let (operation, arguments) = request.operation()?;
    let engine = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        let mut holder = engine.try_lock().map_err(|_| "collector_busy")?;
        holder
            .as_mut()
            .ok_or("collector_unavailable")?
            .call(operation, arguments)
    })
    .await
    .map_err(|_| "collector_unavailable")?
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![recorder])
        .setup(|app| {
            let local_data = app.path().app_local_data_dir()?;
            let executable = std::env::current_exe()?;
            let engine = Engine::launch(
                executable.parent().expect("application directory"),
                &local_data,
            )
            .ok();
            app.manage(Arc::new(Mutex::new(engine)));
            let config = &app.config().app.windows[0];
            let window = WebviewWindowBuilder::from_config(app, config)?
                .on_navigation(|url| {
                    url.scheme() == "http" && url.host_str() == Some("tauri.localhost")
                })
                .build()?;
            let window_for_close = window.clone();
            window.on_window_event(move |event| {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window_for_close.hide();
                }
            });
            let menu = MenuBuilder::new(app)
                .text("show", "Open BBA / افتح BBA")
                .text("quit", "Stop recording and quit / أوقف التسجيل واخرج")
                .build()?;
            TrayIconBuilder::with_id("bba-tray")
                .icon(app.default_window_icon().expect("BBA icon").clone())
                .tooltip("BBA — PC Black Box AI")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "quit" => {
                        let handle = app.clone();
                        tauri::async_runtime::spawn_blocking(move || {
                            if let Ok(mut engine) = handle.state::<Recorder>().lock() {
                                if let Some(engine) = engine.as_mut() {
                                    engine.shutdown();
                                }
                            }
                            handle.exit(0);
                        });
                    }
                    _ => (),
                })
                .build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("start BBA desktop");
}
