import Foundation
import PDFKit
import ImageIO
import UniformTypeIdentifiers

let arguments = CommandLine.arguments
let source = arguments.count > 1 ? arguments[1] : "PraneshMadhuInvitation.pdf"
let output = arguments.count > 2 ? arguments[2] : "assets"
let outputURL = URL(fileURLWithPath: output, isDirectory: true)

guard let document = PDFDocument(url: URL(fileURLWithPath: source)) else {
    fatalError("Could not open PDF: \(source)")
}
try FileManager.default.createDirectory(at: outputURL, withIntermediateDirectories: true)

for index in 0..<document.pageCount {
    guard let page = document.page(at: index) else {
        fatalError("Could not read page \(index + 1)")
    }
    let bounds = page.bounds(for: .cropBox)
    let scale = 2400.0 / bounds.height
    let width = Int((bounds.width * scale).rounded())
    let height = Int((bounds.height * scale).rounded())
    guard let context = CGContext(
        data: nil, width: width, height: height, bitsPerComponent: 8,
        bytesPerRow: width * 4, space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else {
        fatalError("Could not create renderer for page \(index + 1)")
    }
    context.setFillColor(CGColor(gray: 1, alpha: 1))
    context.fill(CGRect(x: 0, y: 0, width: width, height: height))
    context.scaleBy(x: scale, y: scale)
    context.translateBy(x: -bounds.minX, y: -bounds.minY)
    page.draw(with: .cropBox, to: context)

    let destinationURL = outputURL.appendingPathComponent("page-\(index + 1).png")
    guard let image = context.makeImage(),
          let destination = CGImageDestinationCreateWithURL(
              destinationURL as CFURL, UTType.png.identifier as CFString, 1, nil
          ) else {
        fatalError("Could not create PNG for page \(index + 1)")
    }
    CGImageDestinationAddImage(destination, image, nil)
    guard CGImageDestinationFinalize(destination) else {
        fatalError("Could not write \(destinationURL.path)")
    }
    print("Page \(index + 1): \(width) x \(height) -> \(destinationURL.path)")
}
