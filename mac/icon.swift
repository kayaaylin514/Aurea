// Aurea simgesi: koyu bordo zemin, beyaz serif "A" ve etrafında ince halka.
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
    ctx.addPath(shape); ctx.setFillColor(rgb(0x5c122a)); ctx.fillPath()
    ctx.restoreGState()
}
ctx.saveGState()
ctx.addPath(shape); ctx.clip()
ctx.setFillColor(rgb(0x5c122a)); ctx.fill(body)
ctx.restoreGState()

// Halka + serif "A" (eski simgedeki düzen, 512'lik tasarımın 2 katı)
let scale: CGFloat = macStyle ? 0.80 : 1.0
ctx.translateBy(x: 512, y: 512); ctx.scaleBy(x: scale, y: scale); ctx.translateBy(x: -512, y: -512)

ctx.setStrokeColor(CGColor(gray: 1, alpha: 0.5))
ctx.setLineWidth(20)
ctx.strokeEllipse(in: CGRect(x: 512 - 340, y: 512 - 340, width: 680, height: 680))

// Metin çizimi için y eksenini geri çevir
ctx.saveGState()
ctx.translateBy(x: 0, y: 1024); ctx.scaleBy(x: 1, y: -1)
NSGraphicsContext.current = NSGraphicsContext(cgContext: ctx, flipped: false)
let font = NSFont(name: "Georgia", size: 500) ?? NSFont.systemFont(ofSize: 500)
let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: NSColor.white]
let str = NSAttributedString(string: "A", attributes: attrs)
let w = str.size().width
// Büyük harf yüksekliğine göre tam ortaya hizala
str.draw(at: CGPoint(x: 512 - w / 2, y: 512 - font.capHeight / 2 + font.descender))
ctx.restoreGState()

let img = ctx.makeImage()!
let rep = NSBitmapImageRep(cgImage: img)
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
