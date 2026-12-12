// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "Tikora",
    platforms: [.iOS(.v17)],
    products: [.library(name: "TikoraAppCore", targets: ["TikoraAppCore"])],
    targets: [.target(name: "TikoraAppCore", path: "Sources/TikoraAppCore")]
)
