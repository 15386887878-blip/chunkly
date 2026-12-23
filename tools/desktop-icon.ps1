# Package the finished transparent PNG into a multi-resolution Windows icon.
# Run once after replacing the artwork. Node builds use the checked-in ICO.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationCore
$assets = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\assets')).Path
$label = (Get-Content -LiteralPath (Join-Path $assets 'desktop.json') -Encoding UTF8 -Raw | ConvertFrom-Json).name
$source = Join-Path $assets ($label + '.png')
$output = Join-Path $assets ($label + '.ico')
$sizes = 16,20,24,32,40,48,64,96,128,192,256
$tiles = foreach ($size in $sizes) {
    $bitmap = [System.Windows.Media.Imaging.BitmapImage]::new()
    $bitmap.BeginInit()
    $bitmap.CacheOption = [System.Windows.Media.Imaging.BitmapCacheOption]::OnLoad
    $bitmap.CreateOptions = [System.Windows.Media.Imaging.BitmapCreateOptions]::IgnoreImageCache
    $bitmap.DecodePixelWidth = $size
    $bitmap.UriSource = [uri]$source
    $bitmap.EndInit()
    if ($bitmap.PixelHeight -ne $size -or $bitmap.Format.BitsPerPixel -ne 32) { throw 'Expected square RGBA artwork.' }
    $encoder = [System.Windows.Media.Imaging.PngBitmapEncoder]::new()
    $encoder.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
    $stream = [System.IO.MemoryStream]::new()
    try {
        $encoder.Save($stream)
        [PSCustomObject]@{Size = $size; Bytes = $stream.ToArray()}
    } finally { $stream.Dispose() }
}
$buffer = [System.IO.MemoryStream]::new()
$writer = [System.IO.BinaryWriter]::new($buffer)
try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]$tiles.Count)
    $offset = 6 + 16 * $tiles.Count
    foreach ($tile in $tiles) {
        $edge = [byte]($tile.Size % 256)
        $writer.Write([byte[]]@($edge, $edge, 0, 0))
        $writer.Write([uint16]1)
        $writer.Write([uint16]32)
        $writer.Write([uint32]$tile.Bytes.Length)
        $writer.Write([uint32]$offset)
        $offset += $tile.Bytes.Length
    }
    foreach ($tile in $tiles) { $writer.Write($tile.Bytes) }
    $writer.Flush()
    [System.IO.File]::WriteAllBytes($output, $buffer.ToArray())
} finally { $writer.Dispose() }
Write-Output $output
