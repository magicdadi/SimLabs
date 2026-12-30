Add-Type -AssemblyName System.Drawing
$target = Join-Path $PSScriptRoot '..\resources\branding'
New-Item -ItemType Directory -Force $target | Out-Null
$bitmap = [System.Drawing.Bitmap]::new(256,256)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.Color]::FromArgb(255,15,25,33))
$pen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255,80,212,196),10)
$pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$path = [System.Drawing.Drawing2D.GraphicsPath]::new()
$path.AddLine(107,57,107,113)
$path.AddLine(107,113,71,183)
$path.AddBezier(71,183,65,195,71,205,86,205)
$path.AddLine(86,205,170,205)
$path.AddBezier(170,205,185,205,191,195,185,183)
$path.AddLine(185,183,149,113)
$path.AddLine(149,113,149,57)
$graphics.DrawPath($pen,$path)
$graphics.DrawLine($pen,99,54,157,54)
$graphics.DrawLine($pen,94,157,162,157)
$graphics.FillEllipse([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255,80,212,196)),111,171,10,10)
$graphics.FillEllipse([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255,80,212,196)),141,184,7,7)
$png = Join-Path $target 'icon.png'
$bitmap.Save($png,[System.Drawing.Imaging.ImageFormat]::Png)
$bytes=[System.IO.File]::ReadAllBytes($png)
$stream=[System.IO.MemoryStream]::new()
$writer=[System.IO.BinaryWriter]::new($stream)
$writer.Write([uint16]0);$writer.Write([uint16]1);$writer.Write([uint16]1)
$writer.Write([byte]0);$writer.Write([byte]0);$writer.Write([byte]0);$writer.Write([byte]0)
$writer.Write([uint16]1);$writer.Write([uint16]32);$writer.Write([uint32]$bytes.Length);$writer.Write([uint32]22);$writer.Write($bytes)
[System.IO.File]::WriteAllBytes((Join-Path $target 'icon.ico'),$stream.ToArray())
$writer.Dispose();$stream.Dispose();$graphics.Dispose();$bitmap.Dispose();$pen.Dispose();$path.Dispose()
