# Partnership Management System

<div align="center">

![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript)
![Convex](https://img.shields.io/badge/Convex-1.24-4A90E2?style=for-the-badge)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38B2AC?style=for-the-badge&logo=tailwind-css)
![Clerk Auth](https://img.shields.io/badge/Clerk-Auth-6C47FF?style=for-the-badge)

A comprehensive web application for managing group savings, contributions, and loans within a partnership.

[Features](#features) • [Getting Started](#getting-started) • [Documentation](DOCUMENTATION.md) • [Contributing](CONTRIBUTING.md)

</div>

---

## ✨ Features

### 👥 Member Features
- 📝 Submit monthly contributions
- 💰 Request and track loans
- 💬 Real-time group chat
- 📊 Personal financial dashboard
- 📅 Contribution calendar with deadlines
- 🌙 Dark/light theme support

### 👨‍💼 Admin Features
- ✅ Approve/reject contributions
- 💸 Manage loan requests
- 👥 Member management (add, deactivate)
- 📈 Generate financial reports
- ⚙️ System configuration
- 📋 Audit logs and monitoring

### 🔒 Security
- 🔐 Clerk authentication
- 🔑 Role-based access control
- 📝 Complete audit logging
- 🛡️ Input validation
- 🌐 HTTPS encryption

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 18 or higher
- **npm** or **pnpm**
- **Convex account** (free tier available)
- **Clerk account** (free tier available)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/partnersh-final.git
   cd partnersh-final
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   ```
   
   Edit `.env.local` with your credentials:
   ```env
   VITE_CONVEX_URL=https://your-deployment.convex.cloud
   VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_key
   ```

4. **Start development servers**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   Navigate to `http://localhost:5173`

---

## 📁 Project Structure

```
partnersh-final/
├── .github/
│   └── workflows/         # CI/CD pipelines
├── convex/                # Backend (Convex)
│   ├── auth.ts           # Authentication
│   ├── members.ts        # Member management
│   ├── contributions.ts  # Contribution logic
│   ├── loans.ts          # Loan management
│   ├── messages.ts       # Chat functionality
│   ├── reports.ts        # Report generation
│   ├── schema.ts         # Database schema
│   └── http.ts           # HTTP endpoints
├── src/                   # Frontend (React)
│   ├── components/       # React components
│   │   ├── AdminDashboard.tsx
│   │   ├── MemberDashboard.tsx
│   │   ├── ContributionForm.tsx
│   │   ├── LoanRequest.tsx
│   │   ├── Chat.tsx
│   │   └── ...
│   ├── lib/              # Utilities
│   │   ├── utils.ts
│   │   ├── calendarUtils.ts
│   │   └── securityUtils.ts
│   ├── App.tsx           # Root component
│   └── main.tsx          # Entry point
├── .env.example          # Environment template
├── .gitignore
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19, TypeScript |
| Styling | Tailwind CSS |
| Icons | Lucide React |
| Backend | Convex (serverless) |
| Auth | Clerk |
| Build | Vite |
| Notifications | Sonner |

---

## 📚 Documentation

Full documentation is available in [DOCUMENTATION.md](DOCUMENTATION.md):

- [Features Overview](DOCUMENTATION.md#features)
- [User Roles](DOCUMENTATION.md#user-roles)
- [Core Modules](DOCUMENTATION.md#core-modules)
- [Database Schema](DOCUMENTATION.md#database-schema)
- [API Reference](DOCUMENTATION.md#api-reference)
- [Troubleshooting](DOCUMENTATION.md#troubleshooting)

---

## 🤝 Contributing

Contributions are welcome! Please read our [Contributing Guide](CONTRIBUTING.md) for:

- Setting up development environment
- Code style guidelines
- Pull request process
- Reporting issues

---

## 📝 License

This project is proprietary software. All rights reserved.

---

## 🙏 Acknowledgments

- [Convex](https://convex.dev) - Backend infrastructure
- [Clerk](https://clerk.com) - Authentication
- [Tailwind CSS](https://tailwindcss.com) - Styling
- [Lucide](https://lucide.dev) - Icons

---

<div align="center">

**Built with ❤️ using React, Convex, and Clerk**

</div>

