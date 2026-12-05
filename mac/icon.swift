// Aurea simgesi: bordo zemin + beyaz, çizgisel "A" (kullanıcının el çizimi temel alındı).
// Kullanım: swift mac/icon.swift <çıktı.png> <boyut> <mac|full>
//   mac  → macOS tarzı: kenarlarda boşluk, yuvarlak köşeli kare, hafif gölge
//   full → web/iPhone için tam kare (iOS köşeleri kendisi yuvarlar)
import AppKit

let args = CommandLine.arguments
let out = args[1]
let size = CGFloat(Double(args[2])!)
let macStyle = args[3] == "mac"

let cs = CGColorSpaceCreateDeviceRGB()
let ctx = CGContext(data: nil, width: Int(size), height: Int(size), bitsPerComponent: 8, bytesPerRow: 0,
                    space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
// 1024'lük tasarım alanı, y aşağı doğru
ctx.scaleBy(x: size / 1024, y: size / 1024)
ctx.translateBy(x: 0, y: 1024); ctx.scaleBy(x: 1, y: -1)

func rgb(_ hex: UInt32) -> CGColor {
    CGColor(red: CGFloat((hex >> 16) & 255) / 255, green: CGFloat((hex >> 8) & 255) / 255,
            blue: CGFloat(hex & 255) / 255, alpha: 1)
}

// Zemin
let body: CGRect = macStyle ? CGRect(x: 100, y: 100, width: 824, height: 824) : CGRect(x: 0, y: 0, width: 1024, height: 1024)
let shape = macStyle ? CGPath(roundedRect: body, cornerWidth: 185, cornerHeight: 185, transform: nil) : CGPath(rect: body, transform: nil)

if macStyle {   // macOS simgelerindeki yumuşak gölge
    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0, height: 12), blur: 28, color: CGColor(gray: 0, alpha: 0.30))
    ctx.addPath(shape); ctx.setFillColor(rgb(0x6a1832)); ctx.fillPath()
    ctx.restoreGState()
}
ctx.saveGState()
ctx.addPath(shape); ctx.clip()
let grad = CGGradient(colorsSpace: cs, colors: [rgb(0x9a2c4d), rgb(0x7b1e3a), rgb(0x4d0f23)] as CFArray,
                      locations: [0, 0.5, 1])!
ctx.drawLinearGradient(grad, start: CGPoint(x: body.minX, y: body.minY),
                       end: CGPoint(x: body.maxX, y: body.maxY), options: [])
ctx.restoreGState()

// "A": iki bacak + sol ayaktan sağ yukarı uzanan çapraz çizgi
let scale: CGFloat = macStyle ? 0.80 : 1.0
ctx.translateBy(x: 512, y: 512); ctx.scaleBy(x: scale, y: scale); ctx.translateBy(x: -512, y: -512)

let apex = CGPoint(x: 466, y: 314)
let leftFoot = CGPoint(x: 306, y: 710)
let rightFoot = CGPoint(x: 626, y: 710)
let barEnd = CGPoint(x: 719, y: 372)

ctx.setStrokeColor(CGColor(gray: 1, alpha: 1))
ctx.setLineWidth(34)
ctx.setLineCap(.round)
ctx.setLineJoin(.round)
ctx.move(to: leftFoot); ctx.addLine(to: apex); ctx.addLine(to: rightFoot)
ctx.strokePath()
ctx.move(to: leftFoot); ctx.addLine(to: barEnd)
ctx.strokePath()

let img = ctx.makeImage()!
let rep = NSBitmapImageRep(cgImage: img)
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
