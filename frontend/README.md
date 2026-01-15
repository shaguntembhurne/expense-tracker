
# 支出 (Expense Tracker) - Frontend

A premium, cross-platform mobile expense tracker built with React Native and Expo. The app features a high-fidelity dark mode design, real-time insights, goal tracking, and subscription management.

## 🛠 Tech Stack

- **Core**: React Native (0.81), Expo (SDK 52)
- **Language**: TypeScript
- **Routing**: Expo Router (File-based routing)
- **Charts**: Victory Native & React Native Chart Kit
- **Icons**: Expo Vector Icons (Feather)
- **Networking**: Fetch API with custom interceptors
- **Storage**: AsyncStorage (for auth tokens)

## 📂 Folder Structure

```
frontend/
├── app/                  # Screens & Routes (Expo Router)
│   ├── (tabs)/          # Main Tab Navigation (Home, Goals, Insights, Profile)
│   ├── auth/            # Authentication Screens (Login/Signup)
│   └── _layout.tsx      # Root Layout & Theme Provider
├── components/           # Reusable UI Components
├── constants/            # Theme, Colors, Spacing configurations
├── services/            # API Client & Data Interfaces
├── assets/              # Images and Fonts
└── firebase.ts          # External integrations (if applicable)
```

## 🚀 Setup Instructions

### 1. Prerequisites
- Node.js (LTS)
- npm or yarn
- Expo Go app on your phone (for physical device testing)

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Setup

Ensure your backend is running. Update the API URL if testing on a physical device.

Open `services/api.ts`:
```typescript
// For Android Emulator
export const API_BASE_URL = 'http://10.0.2.2:8000/api';

// For Physical Device (same Wi-Fi required)
export const API_BASE_URL = 'http://YOUR_LOCAL_IP:8000/api';
```

### 4. Run the App

```bash
# Start the development server
npx expo start
```

- Press `a` to open in Android Emulator.
- Press `i` to open in iOS Simulator.
- Scan the QR code to open in Expo Go (Physical Device).

## 📱 Navigation Architecture

The app uses **Expo Router** for a seamless file-system based navigation.

- **Stack Navigation**: Handles flow between Auth -> Main App -> Modals.
- **Tab Navigation**: The core interface located in `app/(tabs)/`.
    - **index (Home)**: Card carousel, recent transactions, quick actions.
    - **goals**: Savings targets and progress tracking.
    - **insights**: Detailed financial breakdowns and charts.
    - **profile**: User settings and account management.

## 📡 API Integration

All API calls are centralized in `services/api.ts`.

- **Token Management**: Auto-injects `Authorization: Bearer <token>` for every request using `authenticatedFetch`.
- **Error Handling**: 
    - Automatically detects `401 Unauthorized` and logs the user out.
    - Throws typed `UnauthorizedError` or generic Errors with server messages.
- **Timeouts**: Requests include a 15-second timeout to prevent hanging UI.

## 🎨 Theming & UI

The design system is defined in `constants/theme.ts`.

- **Colors**: A carefully curated dark palette (`COLORS.background`, `COLORS.surface`).
- **Typography**: Consistent font weights and sizes (`FONTS.heavy`, `FONTS.medium`).
- **Standardization**: Unified spacing (`SPACING`) and shadow depths (`SHADOWS`).

**Design Principles:**
- **Minimalist**: Clean interfaces with ample whitespace.
- **Visual Feedback**: Micro-interactions and loading states.
- **Accessibility**: High contrast text and distinguishable action buttons.

## 🛠 Common Commands

| Command | Description |
| :--- | :--- |
| `npm run start` | Start the Expo development server |
| `npm run android` | Run on Android emulator/device |
| `npm run ios` | Run on iOS simulator |
| `npm run lint` | Check for code style issues |
| `npx expo-doctor` | Validate project configuration |

## ❓ Troubleshooting

**Q: Network request failed?**
- Ensure backend is running.
- If using a physical device, ensure phone and PC are on the **same Wi-Fi**.
- Verify `API_BASE_URL` in `services/api.ts`.

**Q: "Unauthorized" error loop?**
- Your token might be expired. The app should auto-logout, but you can manually clear data by reinstalling the app or clearing storage.

**Q: Charts not rendering?**
- Ensure `react-native-svg` is linked correctly (try rebuilding the native app if using development build).
