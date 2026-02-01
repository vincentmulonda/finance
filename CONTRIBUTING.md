# Contributing to Partnership Management System

Thank you for your interest in contributing! This document provides guidelines for contributing.

## Getting Started

### Prerequisites
- Node.js 20+
- npm or pnpm
- Convex account
- Clerk account

### Setting Up Development Environment

1. **Fork the repository**
   - Click the "Fork" button on GitHub
   - Clone your fork locally

2. **Clone and install**
   ```bash
   git clone https://github.com/YOUR-USERNAME/partnersh-final.git
   cd partnersh-final
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your credentials
   ```

4. **Start development servers**
   ```bash
   npm run dev
   ```

## Development Workflow

### 1. Create a Branch
```bash
git checkout -b feature/your-feature-name
```

### 2. Make Changes
- Write clean, readable code
- Follow TypeScript best practices
- Use meaningful variable names
- Add comments for complex logic

### 3. Test Your Changes
```bash
# Run type checking
npx tsc --noEmit

# Run linting
npm run lint

# Build the project
npm run build
```

### 4. Commit Your Changes
```bash
git add .
git commit -m "feat: add your feature description"
```

Follow [conventional commits](https://www.conventionalcommits.org/):
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes
- `refactor`: Code refactoring
- `test`: Adding tests
- `chore`: Maintenance tasks

### 5. Push and Create PR
```bash
git push origin feature/your-feature-name
```
- Open a Pull Request on GitHub
- Describe your changes
- Link any related issues

## Code Style Guidelines

### TypeScript
- Enable strict mode
- Use proper typing (avoid `any`)
- Use interfaces over types for objects
- Export types that are used externally

### React Components
- Use functional components with hooks
- Use proper component naming (PascalCase)
- Extract reusable components
- Use proper prop types
- Keep components small and focused

### CSS (Tailwind)
- Use utility classes consistently
- Follow responsive design patterns
- Support dark mode
- Use semantic color names

### Git
- Write clear commit messages
- Keep commits atomic
- Rebase before merging
- Delete merged branches

## Project Structure

```
partnersh-final/
├── convex/                 # Backend
│   ├── auth.ts            # Authentication
│   ├── members.ts         # Member queries/mutations
│   ├── contributions.ts   # Contribution logic
│   ├── loans.ts           # Loan logic
│   └── schema.ts          # Database schema
├── src/                    # Frontend
│   ├── components/        # React components
│   │   ├── AdminDashboard.tsx
│   │   ├── MemberDashboard.tsx
│   │   └── ...
│   ├── lib/               # Utilities
│   │   ├── utils.ts
│   │   └── calendarUtils.ts
│   └── App.tsx            # Root component
├── .github/workflows/     # CI/CD
└── package.json
```

## Testing

### Running Tests
```bash
npm run test
```

### Writing Tests
- Test component rendering
- Test user interactions
- Test error handling
- Aim for meaningful coverage

## Reporting Issues

### Before Reporting
- Search existing issues
- Test with the latest version
- Reproduce the issue

### When Reporting
- Use a clear title
- Describe the problem
- Provide steps to reproduce
- Include expected vs actual behavior
- Add screenshots if applicable
- Note your environment (OS, browser)

## Code Review Process

1. All PRs require review
2. Address review feedback
3. Maintainers will merge when ready
4. Be respectful and constructive

## Communication

- Use GitHub Issues for bugs and feature requests
- Use Pull Requests for contributions
- Be patient with responses

## Recognition

Contributors will be acknowledged in:
- Release notes
- Documentation credits

---

By contributing, you agree to follow this code of conduct.

