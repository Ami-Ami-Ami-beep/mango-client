# Legt "Mango Client" im Startmenue und auf dem Desktop an (mit Mango-Icon).
# Ausfuehren: Rechtsklick -> "Mit PowerShell ausfuehren", oder im Terminal:
#   powershell -ExecutionPolicy Bypass -File ".\Verknuepfungen erstellen.ps1"

$launcher = $PSScriptRoot
$electron = Join-Path $launcher "node_modules\electron\dist\electron.exe"
$icon     = Join-Path $launcher "assets\mango.ico"

if (-not (Test-Path $electron)) {
    Write-Host "Electron fehlt. Bitte zuerst 'Mango Launcher starten.bat' einmal ausfuehren." -ForegroundColor Red
    exit 1
}

$ziele = @(
    (Join-Path ([Environment]::GetFolderPath('Programs')) "Mango Client.lnk"),
    (Join-Path ([Environment]::GetFolderPath('Desktop'))  "Mango Client.lnk")
)

$shell = New-Object -ComObject WScript.Shell
foreach ($ziel in $ziele) {
    $lnk = $shell.CreateShortcut($ziel)
    $lnk.TargetPath       = $electron
    $lnk.Arguments        = "`"$launcher`""
    $lnk.WorkingDirectory = $launcher
    $lnk.IconLocation     = "$icon,0"
    $lnk.Description      = "Mango Client Launcher"
    $lnk.Save()
    Write-Host "Erstellt: $ziel" -ForegroundColor Green
}
