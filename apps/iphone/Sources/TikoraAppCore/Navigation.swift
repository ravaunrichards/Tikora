public enum TikoraRoute: String, CaseIterable, Identifiable {
    case home, following, discover, create, inbox, live, profile, notifications, settings

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .home: "For You"
        case .following: "Following"
        case .discover: "Discover"
        case .create: "Create"
        case .inbox: "Inbox"
        case .live: "LIVE"
        case .profile: "Profile"
        case .notifications: "Notifications"
        case .settings: "Settings"
        }
    }
}
