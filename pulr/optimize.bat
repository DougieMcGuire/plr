@echo off
title Enhanced Fortnite Performance Optimizer v2.0

REM Check for administrator privileges
net session >nul 2>&1
if %errorLevel% == 0 (
    goto :start
) else (
    echo This script requires Administrator privileges
    echo Please run as Administrator for full optimization
    pause
    exit /b 1
)

:start

echo [1/8] Network Optimization...
REM Network Optimization (parallel execution)
start /b ipconfig /flushdns >nul 2>&1
start /b netsh int tcp set global autotuninglevel=disabled >nul 2>&1
start /b netsh int tcp set global chimney=enabled >nul 2>&1
start /b netsh int tcp set global rss=enabled >nul 2>&1
start /b powershell -Command "Get-NetAdapter | Set-NetAdapterAdvancedProperty -DisplayName 'Power Saving Mode' -DisplayValue 'Disabled' -ErrorAction SilentlyContinue" >nul 2>&1

echo [2/8] Cache Cleanup...
REM Comprehensive Cache Cleanup (parallel execution for speed)
start /b del /f /s /q "%temp%\*" >nul 2>&1
start /b del /f /s /q "%LocalAppData%\Temp\*" >nul 2>&1
start /b del /f /s /q "C:\Windows\Temp\*" >nul 2>&1
start /b del /f /s /q "C:\Windows\Prefetch\*" >nul 2>&1
start /b del /f /s /q "%LocalAppData%\NVIDIA\DXCache\*" >nul 2>&1
start /b del /f /s /q "%LocalAppData%\AMD\DxCache\*" >nul 2>&1
start /b del /f /s /q "%LocalAppData%\D3DSCache\*" >nul 2>&1
del /f /q "%LocalAppData%\IconCache.db" >nul 2>&1

echo [3/8] Service Management...
REM Service Management (batched)
net stop "Windows Search" "DiagTrack" "WerSvc" "Themes" "Spooler" /y >nul 2>&1

echo [4/8] CPU Optimization...
REM CPU & Performance (efficient power plan switch)
powercfg -setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c >nul 2>&1
powercfg -setacvalueindex scheme_current sub_processor PROCTHROTTLEMIN 100 >nul 2>&1
powercfg -setacvalueindex scheme_current sub_processor PROCTHROTTLEMAX 100 >nul 2>&1

echo [5/8] Registry Tweaks...
REM Registry Optimizations (batched registry writes)
reg add "HKLM\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters" /v TcpAckFrequency /t REG_DWORD /d 1 /f >nul 2>&1 &^
reg add "HKLM\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters" /v TCPNoDelay /t REG_DWORD /d 1 /f >nul 2>&1 &^
reg add "HKLM\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters" /v DefaultTTL /t REG_DWORD /d 64 /f >nul 2>&1 &^
reg add "HKLM\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters" /v TcpWindowSize /t REG_DWORD /d 65536 /f >nul 2>&1

reg add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile" /v SystemResponsiveness /t REG_DWORD /d 0 /f >nul 2>&1 &^
reg add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile" /v NetworkThrottlingIndex /t REG_DWORD /d 4294967295 /f >nul 2>&1 &^
reg add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile\Tasks\Games" /v "GPU Priority" /t REG_DWORD /d 8 /f >nul 2>&1 &^
reg add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile\Tasks\Games" /v Priority /t REG_DWORD /d 6 /f >nul 2>&1

echo [6/8] Graphics and Game Mode...
reg add "HKCU\System\GameConfigStore" /v GameDVR_Enabled /t REG_DWORD /d 0 /f >nul 2>&1
reg add "HKCU\System\GameConfigStore" /v GameDVR_FSEBehaviorMode /t REG_DWORD /d 2 /f >nul 2>&1
reg add "HKCU\Software\Microsoft\GameBar" /v AutoGameModeEnabled /t REG_DWORD /d 1 /f >nul 2>&1

REM Graphics and Priority Optimizations
reg add "HKLM\SYSTEM\CurrentControlSet\Control\GraphicsDrivers" /v HwSchMode /t REG_DWORD /d 1 /f >nul 2>&1
reg add "HKCU\Software\Microsoft\Avalon.Graphics" /v DisableHWAcceleration /t REG_DWORD /d 0 /f >nul 2>&1
reg add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options\FortniteClient-Win64-Shipping.exe\PerfOptions" /v CpuPriorityClass /t REG_DWORD /d 3 /f >nul 2>&1

echo [7/8] Advanced Optimizations...
REM Advanced Memory & System Optimizations
reg add "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management" /v DisablePagingExecutive /t REG_DWORD /d 1 /f >nul 2>&1 &^
reg add "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management" /v LargeSystemCache /t REG_DWORD /d 0 /f >nul 2>&1 &^
reg add "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\kernel" /v GlobalTimerResolutionRequests /t REG_DWORD /d 1 /f >nul 2>&1

REM Power & Visual Effects Optimizations
reg add "HKLM\SYSTEM\CurrentControlSet\Control\Power" /v CsEnabled /t REG_DWORD /d 0 /f >nul 2>&1 &^
reg add "HKCU\Control Panel\Desktop" /v Win8DpiScaling /t REG_DWORD /d 0 /f >nul 2>&1 &^
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\VisualEffects" /v VisualFXSetting /t REG_DWORD /d 2 /f >nul 2>&1

echo [8/8] Final Cleanup...
REM Windows Update & Defender (fast optimization)
reg add "HKLM\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU" /v NoAutoUpdate /t REG_DWORD /d 1 /f >nul 2>&1
start /b net stop wuauserv /y >nul 2>&1
start /b powershell -Command "Add-MpPreference -ExclusionPath 'C:\Program Files\Epic Games\Fortnite' -ErrorAction SilentlyContinue" >nul 2>&1

REM Browser Cache Cleanup (excluding Chrome, parallel execution)
start /b taskkill /F /IM msedge.exe >nul 2>&1
start /b taskkill /F /IM firefox.exe >nul 2>&1
start /b rd /s /q "%LocalAppData%\Microsoft\Edge\User Data\Default\Cache" >nul 2>&1

REM Final Memory Optimization
start /b powershell -Command "[System.GC]::Collect()" >nul 2>&1
echo off | clip

echo Complete! Optimization finished.
taskkill /f /im cmd.exe