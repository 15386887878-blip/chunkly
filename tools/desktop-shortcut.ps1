$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$python = (Get-Command pythonw.exe -CommandType Application | Select-Object -First 1).Source
$server = (Resolve-Path -LiteralPath (Join-Path $root 'ai\server.py')).Path
$label = (Get-Content -LiteralPath (Join-Path $root 'assets\desktop.json') -Encoding UTF8 -Raw | ConvertFrom-Json).name
if ($label -notmatch '^[\p{L}\p{N}]{1,32}$') { throw 'Unexpected desktop app name.' }
$icon = (Resolve-Path -LiteralPath (Join-Path $root ('assets\' + $label + '.ico'))).Path
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
if (-not $desktop -or -not $python) { throw 'Windows desktop or pythonw.exe is unavailable.' }
$file = Join-Path $desktop ($label + '.lnk')
$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($file)
$arguments = '-I -X utf8 "' + $server + '" --desktop'
if ((Test-Path -LiteralPath $file) -and ($link.TargetPath -ne $python -or $link.Arguments -ne $arguments)) {
    throw 'A different shortcut already exists. No changes were made.'
}
$link.TargetPath = $python
$link.Arguments = $arguments
$link.Description = $label
$link.WorkingDirectory = $root
$link.IconLocation = $icon + ',0'
$link.Save()
$verify = $shell.CreateShortcut($file)
if ($verify.TargetPath -ne $python -or $verify.Arguments -ne $arguments -or $verify.IconLocation -ne ($icon + ',0')) { throw 'Shortcut verification failed.' }
Write-Output $file
