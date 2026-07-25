# Hoodie Diamond

Backend for a chance-based gaming platform with provably fair RNG, real-time gameplay, marketplace, and payment integration.

## Features

- Provably fair RNG with client verification
- Multiple game modes: slots, cases, contracts, upgrades
- Real-time gameplay via Socket.io
- Marketplace with player-to-player trading
- Payments: PayPal, Stripe, TON blockchain
- Redis caching and Socket.io scaling
- Rate limiting, input validation, encryption
- Jest tests and load testing config

## Tech Stack

- Runtime: Node.js + TypeScript
- API: Express.js
- Real-time: Socket.io with Redis adapter
- Database: MongoDB + Mongoose
- Cache: Redis
- Payments: PayPal SDK, Stripe, TON Web
- Testing: Jest, Artillery
- Deployment: Docker, Docker Compose

## Quick Start

```bash
cp .env.example .env
npm install
npm run build
npm run dev
```

## Project Structure

hoodie-diamond/
  src/
    server.ts — Entry point
    ...
  Dockerfile
  docker-compose.yml
  jest.config.js
  tsconfig.json
  architecture.md
  chance_system_architecture.md
  contract_mechanics.md
  profile_systems_design.md
  upgrade_mechanics.md
  load-test.yml

## Documentation

- architecture.md — System architecture overview
- chance_system_architecture.md — Chance system design
- contract_mechanics.md — Contract mechanics
- profile_systems_design.md — Profile systems design
- upgrade_mechanics.md — Upgrade mechanics
- RUNNING_AND_TESTING_GUIDE.md — Setup and testing guide