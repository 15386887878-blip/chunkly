$ErrorActionPreference = 'Stop'
$plan = Get-Content -Raw -Encoding UTF8 -LiteralPath '.work/script.json' | ConvertFrom-Json
$voice = New-Object -ComObject SAPI.SpVoice
$voice.Voice = $voice.GetVoices("Language=409").Item(0)
$voice.Rate = -1
$dir = (Resolve-Path -LiteralPath '.work/voices').Path
for ($i = 0; $i -lt $plan.lines.Length; $i++) {
    $file = Join-Path $dir "$i.wav"
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Format.Type = 22
    $stream.Open($file, 3, $false)
    $voice.AudioOutputStream = $stream
    [void] $voice.Speak($plan.lines[$i], 16)
    $stream.Close()
}
Write-Output "$i spoken examples saved."
