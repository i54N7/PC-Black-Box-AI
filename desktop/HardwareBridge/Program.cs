// Sensor traversal and CPU temperature priorities adapted from PC Black Box V7.1.
// See LICENSE-original.txt for attribution.
using System.Management;
using System.Text.Json;
using LibreHardwareMonitor.Hardware;

internal static class Program
{
    private const int MaxDevices = 32;

    private static async Task<int> Main(string[] args)
    {
        if (args.Length == 1 && args[0] == "--diagnose-cpu")
            return DiagnoseCpu();
        if (args.Length == 2 && args[0] == "--cpu-pipe")
            return await StreamCpu(args[1]);
        if (args.Length != 0) return 2;
        using var parent = new CancellationTokenSource();
        _ = Task.Run(() =>
        {
            try
            {
                while (Console.In.Read() >= 0) { }
            }
            finally
            {
                parent.Cancel();
            }
        });
        var computer = new Computer
        {
            IsCpuEnabled = true,
            IsGpuEnabled = true,
            IsStorageEnabled = true,
        };
        var modules = Task.Run(ReadModules);
        try
        {
            computer.Open();
            while (!parent.IsCancellationRequested)
            {
                var hardware = computer.Hardware.SelectMany(Update).ToArray();
                var cpu = hardware.Where(h => h.HardwareType == HardwareType.Cpu).Take(MaxDevices);
                var gpus = hardware.Where(h => h.HardwareType.ToString().StartsWith("Gpu", StringComparison.Ordinal)).Take(MaxDevices);
                var drives = hardware.Where(h => h.HardwareType == HardwareType.Storage).Take(MaxDevices);
                var snapshot = new
                {
                    version = 1,
                    cpu = cpu.Select(h => new
                    {
                        temperature_c = ReadCpuTemperature(h),
                        package_w = Read(h, SensorType.Power, 2000, n => Match(n, "package"), minimum: 0.001),
                    }),
                    gpus = gpus.Select(h => new
                    {
                        model = h.Name,
                        utilization_pct = Read(h, SensorType.Load, 100,
                            n => n is "gpu core" or "gpu total" ? 3 : n is "core" or "d3d 3d" ? 2 : 0),
                        temperature_c = Read(h, SensorType.Temperature, 130,
                            n => n is "gpu core" or "gpu temperature" ? 3 : n.Contains("hot spot") ? 1 : 0, minimum: 1),
                        vram_used_mb = Read(h, SensorType.SmallData, 2_000_000, n => Match(n, "memory used")),
                        vram_total_mb = Read(h, SensorType.SmallData, 2_000_000, n => Match(n, "memory total")),
                        core_mhz = Read(h, SensorType.Clock, 100_000, n => Match(n, "core")),
                        memory_mhz = Read(h, SensorType.Clock, 100_000, n => Match(n, "memory")),
                        power_w = Read(h, SensorType.Power, 2000,
                            n => n.Contains("board") ? 3 : n.Contains("package") ? 2 : Match(n, "gpu power")),
                    }),
                    drives = drives.Select(h => new
                    {
                        model = h.Name,
                        temperature_c = Read(h, SensorType.Temperature, 130, _ => 1, minimum: 1),
                        activity_pct = Read(h, SensorType.Load, 100, n => Match(n, "activity")),
                    }),
                    memory_modules = modules.IsCompletedSuccessfully ? modules.Result : [],
                };
                Console.WriteLine(JsonSerializer.Serialize(snapshot));
                await Console.Out.FlushAsync();
                await Task.Delay(TimeSpan.FromSeconds(3), parent.Token);
            }
            return 0;
        }
        catch (OperationCanceledException)
        {
            return 0;
        }
        catch (IOException)
        {
            return 1;
        }
        finally
        {
            computer.Close();
        }
    }

    // Elevated mode: outbound telemetry only. No command reader, file writes,
    // remote connection, or arbitrary destination accepted.
    private static async Task<int> StreamCpu(string name)
    {
        if (!System.Text.RegularExpressions.Regex.IsMatch(name, @"\ABBA-Cpu-[a-f0-9]{32}\z"))
            return 2;
        using var identity = System.Security.Principal.WindowsIdentity.GetCurrent();
        if (!new System.Security.Principal.WindowsPrincipal(identity)
                .IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator))
            return 3;

        // Identification prevents a lower-integrity server from impersonating
        // this elevated client. A local reader can receive numeric samples only.
        using var pipe = new System.IO.Pipes.NamedPipeClientStream(".", name,
            System.IO.Pipes.PipeDirection.Out, System.IO.Pipes.PipeOptions.Asynchronous,
            System.Security.Principal.TokenImpersonationLevel.Identification);
        var computer = new Computer { IsCpuEnabled = true };
        try
        {
            using (var connect = new CancellationTokenSource(TimeSpan.FromSeconds(10)))
                await pipe.ConnectAsync(connect.Token);
            computer.Open();
            while (true)
            {
                var cpu = computer.Hardware.SelectMany(Update)
                    .Where(h => h.HardwareType == HardwareType.Cpu).Take(MaxDevices)
                    .Select(h => new
                    {
                        temperature_c = ReadCpuTemperature(h),
                        package_w = Read(h, SensorType.Power, 2000, n => Match(n, "package"), minimum: 0.001)
                    }).ToArray();
                var bytes = System.Text.Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new { version = 1, cpu }) + "\n");
                if (bytes.Length > 8192) return 4;
                using var write = new CancellationTokenSource(TimeSpan.FromSeconds(5));
                await pipe.WriteAsync(bytes.AsMemory(), write.Token);
                await pipe.FlushAsync(write.Token);
                await Task.Delay(TimeSpan.FromSeconds(3));
            }
        }
        catch (Exception e) when (e is IOException or OperationCanceledException or UnauthorizedAccessException)
        {
            return 0;
        }
        finally { computer.Close(); }
    }

    private static IEnumerable<IHardware> Update(IHardware device)
    {
        try
        {
            device.Update();
        }
        catch (Exception e) when (e is UnauthorizedAccessException or IOException or InvalidOperationException)
        {
            yield break;
        }
        yield return device;
        foreach (var child in device.SubHardware.SelectMany(Update))
            yield return child;
    }

    // Opt-in standalone diagnostic. Do not change the normal collector protocol.
    private static int DiagnoseCpu()
    {
        using var identity = System.Security.Principal.WindowsIdentity.GetCurrent();
        var principal = new System.Security.Principal.WindowsPrincipal(identity);
        var library = typeof(Computer).Assembly;
        Console.WriteLine($"Elevated: {principal.IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator)}");
        Console.WriteLine($"Library: {library.GetName().Version}; runtime: {Environment.Version}; x64: {Environment.Is64BitProcess}");
        Console.WriteLine($"Library path: {library.Location}");
        var computer = new Computer { IsCpuEnabled = true };
        try
        {
            computer.Open();
            for (int i = 0; i < 3; i++)
            {
                var hardware = computer.Hardware.SelectMany(Update).ToArray();
                Console.WriteLine($"CPU diagnostic sample {i + 1}");
                foreach (var cpu in hardware.Where(h => h.HardwareType == HardwareType.Cpu))
                {
                    Console.WriteLine(cpu.Name);
                    foreach (var sensor in CpuSensors(cpu).Where(s => s.SensorType == SensorType.Temperature || s.SensorType == SensorType.Power))
                        Console.WriteLine($"{sensor.SensorType} | {sensor.Name} | {sensor.Value?.ToString(System.Globalization.CultureInfo.InvariantCulture) ?? "null"}");
                    Console.WriteLine($"Selected temperature: {ReadCpuTemperature(cpu)?.ToString(System.Globalization.CultureInfo.InvariantCulture) ?? "null"}");
                }
                if (i < 2) Thread.Sleep(1000);
            }
            return 0;
        }
        finally { computer.Close(); }
    }

    private static int Match(string name, string fragment) => name.Contains(fragment) ? 1 : 0;

    private static IEnumerable<ISensor> CpuSensors(IHardware device)
    {
        foreach (var sensor in device.Sensors) yield return sensor;
        foreach (var child in device.SubHardware)
            foreach (var sensor in CpuSensors(child)) yield return sensor;
    }

    // Package temperature first; otherwise choose the hottest available core.
    private static double? ReadCpuTemperature(IHardware device)
    {
        return CpuSensors(device)
            .Where(s => s.SensorType == SensorType.Temperature && s.Value is float v &&
                        float.IsFinite(v) && v >= 1 && v <= 130)
            .Select(s => (Value: s.Value.GetValueOrDefault(), Rank: CpuTemperature(s.Name.ToLowerInvariant())))
            .Where(s => s.Rank > 0)
            .OrderByDescending(s => s.Rank).ThenByDescending(s => s.Value)
            .Select(s => (double?)s.Value).FirstOrDefault();
    }

    private static int CpuTemperature(string name) =>
        name.Contains("distance") || name.Contains("tjmax") || name.Contains("offset") ? 0 :
        name.Contains("tctl") || name.Contains("tdie") ? 4 :
        name.Contains("package") ? 3 : name.Contains("core max") ? 2 : name.Contains("core average") ? 1 : name.Contains("core") ? 2 : Match(name, "cpu");

    private static double? Read(IHardware device, SensorType type, double max, Func<string, int> rank, double minimum = 0)
    {
        return device.Sensors.Where(s => s.SensorType == type && s.Value is float v &&
                                         float.IsFinite(v) && v >= minimum && v <= max)
            .Select(s => (Value: s.Value, Rank: rank(s.Name.ToLowerInvariant())))
            .Where(candidate => candidate.Rank > 0)
            .OrderByDescending(candidate => candidate.Rank)
            .Select(candidate => (double?)candidate.Value)
            .FirstOrDefault();
    }

    private record Module(ulong? capacity_bytes, uint? speed_mt_s);

    private static Module[] ReadModules()
    {
        try
        {
            using var search = new ManagementObjectSearcher("SELECT Capacity, ConfiguredClockSpeed FROM Win32_PhysicalMemory");
            using var results = search.Get();
            return results.Cast<ManagementObject>().Take(MaxDevices).Select(module =>
            {
                using (module)
                    return new Module(module["Capacity"] as ulong?, module["ConfiguredClockSpeed"] as uint?);
            }).ToArray();
        }
        catch (Exception e) when (e is ManagementException or UnauthorizedAccessException or System.Runtime.InteropServices.COMException)
        {
            return [];
        }
    }
}
