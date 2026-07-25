# Hoodie Diamond - Project Architecture

## Overview
Hoodie Diamond is an entertainment service featuring casino-like game modes including Slots, Cases, Contract, and Upgrade. The platform supports real-time interactions, user balance tracking, and secure withdrawal systems. The color scheme is green-gray, emphasizing a sleek, modern aesthetic.

## Tech Stack
- **Frontend**: React (with TypeScript for type safety)
- **Backend**: Node.js with Express.js
- **Database**: MongoDB (with Mongoose for schema management)
- **Real-time Communication**: Socket.io for WebSocket connections
- **Authentication**: JWT (JSON Web Tokens) with bcrypt for password hashing
- **State Management**: Redux Toolkit for client-side state
- **Styling**: Styled Components with green-gray color palette
- **Deployment**: Docker for containerization, Nginx for reverse proxy

## System Components

### Frontend Components
- **App Shell**: Main layout with navigation, header, and footer
- **Authentication Components**: Login, Register, Password Reset
- **Game Mode Components**:
  - SlotsGame: Interactive slot machine interface
  - CasesGame: Case opening mechanics
  - ContractGame: Contract negotiation interface
  - UpgradeGame: Item upgrade system
- **Balance Components**: Balance display, transaction history, withdrawal form
- **Real-time Components**: Live chat, game notifications, balance updates

### Backend Components
- **API Routes**: RESTful endpoints for user management, game logic, transactions
- **Authentication Middleware**: JWT validation, session management
- **Game Logic Services**: Individual services for each game mode
- **Balance Service**: Handles deposits, withdrawals, transaction logging
- **Real-time Service**: Socket.io server for live updates
- **Database Models**: User, GameSession, Transaction, Inventory schemas

### Database Schema
- **Users**: id, username, email, password_hash, balance, created_at, last_login
- **GameSessions**: id, user_id, game_type, bet_amount, result, timestamp
- **Transactions**: id, user_id, type (deposit/withdrawal), amount, status, timestamp
- **Inventory**: id, user_id, item_type, item_value, acquired_at

## Data Flow

### User Registration/Login
1. User submits credentials via frontend form
2. Frontend sends POST request to /auth/login or /auth/register
3. Backend validates credentials, generates JWT token
4. Token stored in localStorage, user redirected to dashboard

### Game Play Flow
1. User selects game mode and places bet
2. Frontend sends game request to backend with bet amount
3. Backend validates balance, executes game logic
4. Result calculated, balance updated in database
5. Real-time update sent via Socket.io to update UI
6. Transaction logged for history tracking

### Balance Management
1. User initiates withdrawal request
2. Backend validates request, processes through payment gateway
3. Balance updated, transaction status tracked
4. Real-time notification sent to user

### Real-time Interactions
- Socket.io connections established on login
- Events: game_results, balance_updates, chat_messages
- Frontend listens for events to update state automatically

## User Authentication
- JWT-based authentication with refresh tokens
- Password hashing using bcrypt
- Rate limiting on login attempts
- Session management with automatic logout on inactivity
- Two-factor authentication option for enhanced security

## State Management
- **Redux Store Structure**:
  - auth: { user, token, isAuthenticated }
  - games: { currentGame, gameHistory, activeBets }
  - balance: { currentBalance, transactionHistory, pendingWithdrawals }
  - ui: { theme (green-gray), notifications, loadingStates }

- **State Updates**: Triggered by user actions and real-time events
- **Persistence**: Balance and user data persisted to localStorage

## Game Mode Integration

### Slots
- Random number generation for reel outcomes
- Payout calculations based on symbol combinations
- Integration with balance service for bet deduction/winnings

### Cases
- Case inventory management
- Random item generation with weighted probabilities
- Inventory updates upon case opening

### Contract
- Negotiation mechanics with AI or peer-to-peer options
- Contract fulfillment tracking
- Balance transfers between users

### Upgrade
- Item rarity system with upgrade costs
- Success/failure probabilities
- Inventory modifications based on upgrade results

## Real-time Features
- Live balance updates during gameplay
- Real-time chat for user interaction
- Game result notifications
- Live leaderboard updates
- Maintenance announcements

## Balance Tracking & Withdrawal
- Real-time balance display across all components
- Transaction history with filtering and search
- Secure withdrawal process with KYC verification
- Integration with payment processors (Stripe, PayPal)
- Fraud detection and prevention measures

## Security Considerations
- HTTPS encryption for all communications
- Input validation and sanitization
- Rate limiting on API endpoints
- Audit logging for all financial transactions
- Regular security audits and penetration testing

## Scalability
- Horizontal scaling with load balancers
- Database sharding for user data
- CDN for static assets
- Caching layer (Redis) for frequently accessed data

## Color Scheme Integration
- Primary: Dark green (#2E8B57)
- Secondary: Medium gray (#808080)
- Accent: Light green (#90EE90)
- Background: Dark gray (#2F2F2F)
- Text: Light gray (#D3D3D3)

All UI components styled with green-gray palette for consistent branding.