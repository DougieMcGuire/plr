@echo off
setlocal enabledelayedexpansion
title crosshair_overlay

REM Get the crosshair image path from the first argument
set "CROSSHAIR_PATH=%~1"

REM Check if crosshair path is provided
if "%CROSSHAIR_PATH%"=="" (
    echo No crosshair path provided
    exit /b 1
)

REM Check if file exists
if not exist "%CROSSHAIR_PATH%" (
    echo Crosshair file not found: %CROSSHAIR_PATH%
    exit /b 1
)

REM Create a PowerShell script to display the crosshair overlay
set "PS_SCRIPT=%TEMP%\crosshair_overlay_%RANDOM%.ps1"

(
echo Add-Type -AssemblyName System.Windows.Forms
echo Add-Type -AssemblyName System.Drawing
echo.
echo # Create the overlay form
echo $form = New-Object System.Windows.Forms.Form
echo $form.Text = "crosshair_overlay"
echo $form.BackColor = [System.Drawing.Color]::Magenta
echo $form.TransparencyKey = [System.Drawing.Color]::Magenta
echo $form.TopMost = $true
echo $form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
echo $form.ShowInTaskbar = $false
echo $form.WindowState = [System.Windows.Forms.FormWindowState]::Normal
echo.
echo # Load the crosshair image
echo try {
echo     $image = [System.Drawing.Image]::FromFile^("%CROSSHAIR_PATH%"^)
echo     $pictureBox = New-Object System.Windows.Forms.PictureBox
echo     $pictureBox.Image = $image
echo     $pictureBox.SizeMode = [System.Windows.Forms.PictureBoxSizeMode]::Zoom
echo     $pictureBox.BackColor = [System.Drawing.Color]::Transparent
echo     
echo     # Set size based on image, max 100x100
echo     $maxSize = 100
echo     if ^($image.Width -gt $maxSize -or $image.Height -gt $maxSize^) {
echo         $ratio = [Math]::Min^($maxSize / $image.Width, $maxSize / $image.Height^)
echo         $newWidth = [int]^($image.Width * $ratio^)
echo         $newHeight = [int]^($image.Height * $ratio^)
echo     } else {
echo         $newWidth = $image.Width
echo         $newHeight = $image.Height
echo     }
echo     
echo     $form.Size = New-Object System.Drawing.Size^($newWidth, $newHeight^)
echo     $pictureBox.Size = New-Object System.Drawing.Size^($newWidth, $newHeight^)
echo     $pictureBox.Location = New-Object System.Drawing.Point^(0, 0^)
echo     
echo     # Center the form on screen
echo     $screenWidth = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Width
echo     $screenHeight = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Height
echo     $form.StartPosition = [System.Windows.Forms.FormStartPosition]::Manual
echo     $form.Location = New-Object System.Drawing.Point^(^($screenWidth / 2 - $newWidth / 2^), ^($screenHeight / 2 - $newHeight / 2^)^)
echo     
echo     $form.Controls.Add^($pictureBox^)
echo     
echo     # Make it draggable
echo     $mouseDown = $false
echo     $lastLocation = New-Object System.Drawing.Point^(0, 0^)
echo     
echo     $pictureBox.Add_MouseDown^({
echo         $script:mouseDown = $true
echo         $script:lastLocation = $_.Location
echo     }^)
echo     
echo     $pictureBox.Add_MouseMove^({
echo         if ^($script:mouseDown^) {
echo             $form.Location = New-Object System.Drawing.Point^(
echo                 ^($form.Location.X + $_.X - $script:lastLocation.X^),
echo                 ^($form.Location.Y + $_.Y - $script:lastLocation.Y^)
echo             ^)
echo         }
echo     }^)
echo     
echo     $pictureBox.Add_MouseUp^({
echo         $script:mouseDown = $false
echo     }^)
echo     
echo     # Right-click to close
echo     $pictureBox.Add_MouseClick^({
echo         if ^($_.Button -eq [System.Windows.Forms.MouseButtons]::Right^) {
echo             $form.Close^(^)
echo         }
echo     }^)
echo     
echo     # Double-click to close
echo     $pictureBox.Add_DoubleClick^({
echo         $form.Close^(^)
echo     }^)
echo     
echo     # Show the form
echo     [System.Windows.Forms.Application]::Run^($form^)
echo     
echo } catch {
echo     Write-Host "Failed to load crosshair image: $_"
echo     Start-Sleep 2
echo     exit 1
echo }
) > "%PS_SCRIPT%"

REM Run the PowerShell script with proper title
powershell -WindowStyle Hidden -ExecutionPolicy Bypass -Command "& { $host.ui.RawUI.WindowTitle = 'crosshair_overlay'; & '%PS_SCRIPT%' }"

REM Clean up
del "%PS_SCRIPT%" >nul 2>&1

exit /b 0