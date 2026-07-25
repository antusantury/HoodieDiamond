# Hoodie Diamond Chance System - Running and Testing Guide

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Development Environment](#development-environment)
4. [Production Deployment](#production-deployment)
5. [Testing Procedures](#testing-procedures)
6. [Monitoring and Health Checks](#monitoring-and-health-checks)
7. [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements
- **Node.js**: 18+ (LTS recommended)
- **MongoDB**: 7+ (with MongoDB Atlas or local installation)
- **Redis**: 7+ (for caching and Socket.io scaling)
- **Docker & Docker Compose**: For containerized deployment (optional but recommended)

### Development Tools
- **Git**: For version control
- **npm**: Package manager (comes with Node.js)
- **Jest**: Testing framework (included in dependencies)
- **Artillery**: Load testing tool

### External Services (Production)
- **MongoDB Atlas**: Cloud database service
- **Redis Cloud/ElastiCache**: Cloud Redis service
- **Payment Providers**: PayPal, Stripe, TON Web API keys
- **Monitoring**: Sentry, DataDog (optional)

## Environment Setup

### 1. Clone the Repository
```bash
git clone <repository-url>
cd hoodie-diamond-chance-system
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Configuration

#### Development Environment
```bash
cp .env.example .env
```

Edit `.env` with your local configuration:
```env
# Database Configuration
MONGODB_URI=mongodb://localhost:27017/hoodie-diamond-chance

# Server Configuration
PORT=3000
NODE_ENV=development

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=24h

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=1000

# Redis (for caching and Socket.io adapter)
REDIS_URL=redis://localhost:6379

# Monitoring (optional for development)
SENTRY_DSN=your_sentry_dsn_here
DATADOG_API_KEY=your_datadog_api_key_here
DATADOG_APP_KEY=your_datadog_app_key_here
```

#### Production Environment
```bash
cp .env.production .env
```

Edit `.env` with production values:
```env
# Production Database (MongoDB Atlas)
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/hoodie-diamond-prod

# Production Server
PORT=3000
NODE_ENV=production

# Strong JWT Secret (generate randomly)
JWT_SECRET=your-production-jwt-secret-here

# Redis Cloud/ElastiCache
REDIS_URL=redis://username:password@your-redis-host:6379

# Payment Configuration
PAYPAL_CLIENT_ID=your_paypal_client_id
PAYPAL_CLIENT_SECRET=your_paypal_client_secret
STRIPE_SECRET_KEY=your_stripe_secret_key
TON_WEB_API_KEY=your_ton_web_api_key

# Monitoring
SENTRY_DSN=your_production_sentry_dsn
DATADOG_API_KEY=your_datadog_api_key
DATADOG_APP_KEY=your_datadog_app_key
```

### 4. Database Setup

#### Local MongoDB (Development)
```bash
# Using Docker
docker run -d -p 27017:27017 --name mongodb \
  -e MONGO_INITDB_ROOT_USERNAME=admin \
  -e MONGO_INITDB_ROOT_PASSWORD=password \
  mongo:7-jammy

# Or using local installation
brew install mongodb/brew/mongodb-community  # macOS
sudo apt install mongodb                    # Ubuntu
```

#### Local Redis (Development)
```bash
# Using Docker
docker run -d -p 6379:6379 --name redis redis:7-alpine

# Or using local installation
brew install redis  # macOS
sudo apt install redis-server  # Ubuntu
```

#### Database Indexes
```bash
# Create optimized indexes
node database-indexes.js
```

## Development Environment

### Starting the Development Server

1. **Ensure databases are running**
```bash
# Check MongoDB
docker ps | grep mongodb

# Check Redis
docker ps | grep redis
```

2. **Start the development server**
```bash
npm run dev
```

The server will start on `http://localhost:3000` with hot reloading enabled.

### Development Workflow

#### Code Quality Checks
```bash
# Run linter
npm run lint

# Run type checking
npm run type-check

# Run all checks
npm run ci
```

#### Database Seeding (Development)
```bash
# Seed sample data
npm run seed

# Create indexes
npm run create-indexes
```

#### API Testing with cURL
```bash
# Health check
curl http://localhost:3000/health

# Register user
curl -X POST http://localhost:3000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","email":"test@example.com","password":"password123"}'

# Login
curl -X POST http://localhost:3000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{"identifier":"testuser","password":"password123"}'
```

## Production Deployment

### Docker Compose Deployment

1. **Prepare production environment**
```bash
cp .env.production .env
# Edit .env with production values
```

2. **Start all services**
```bash
docker-compose up -d
```

3. **Verify deployment**
```bash
# Check container status
docker-compose ps

# Check health endpoints
curl http://localhost/health
curl http://localhost/api/health/ready
curl http://localhost/api/health/metrics
```

### Manual Production Deployment

1. **Build the application**
```bash
npm run build
```

2. **Start production server**
```bash
npm start
```

### Scaling Considerations

#### Horizontal Scaling with Redis
The application is designed for horizontal scaling:
- Redis adapter automatically handles Socket.io clustering
- Stateless application design
- Database connection pooling
- Load balancer ready

#### Database Scaling
- MongoDB sharding support
- Read/write splitting capability
- Connection pooling optimization

### SSL/TLS Configuration (Production)

#### Using Nginx Reverse Proxy
```nginx
# nginx.conf
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Testing Procedures

### Unit Testing

#### Running Unit Tests
```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test file
npm test -- ChanceService.test.ts

# Run tests in watch mode
npm run test:watch
```

#### Test Structure
- **Unit Tests**: Individual component testing
- **Integration Tests**: Service interaction testing
- **RNG Tests**: Provably fair randomness verification
- **Anti-cheat Tests**: Fraud detection validation

#### Key Test Categories

**RNG Engine Tests**
```bash
npm test -- RNGEngine.test.ts
```
- Verifies cryptographically secure random generation
- Tests provably fair seed generation
- Validates client verification capabilities

**Probability Engine Tests**
```bash
npm test -- ProbabilityEngine.test.ts
```
- Tests RTP calculations (96.5% slots, 86.5% cases, etc.)
- Validates house edge enforcement
- Checks balance-based probability adjustments

**Chance Service Tests**
```bash
npm test -- ChanceService.test.ts
```
- Tests game mechanics for all modes
- Validates payout calculations
- Verifies audit trail creation

### Load Testing

#### Using Artillery
```bash
# Install Artillery globally
npm install -g artillery

# Run load tests
artillery run load-test.yml

# Run with custom configuration
artillery run --config load-test-config.yml load-test.yml
```

#### Load Test Scenarios

**User Registration & Authentication**
- Simulates user signups and logins
- Tests authentication rate limiting

**Slot Game Play**
- High-frequency slot game requests
- Tests real-time payout calculations
- Validates Socket.io performance

**Case Opening**
- Tests case opening mechanics
- Validates inventory management
- Checks anti-cheat system performance

**Marketplace Operations**
- Tests item listings and purchases
- Validates transaction processing

#### Load Test Configuration
```yaml
config:
  target: 'http://localhost:3000'
  phases:
    - duration: 60
      arrivalRate: 10
      name: "Warm up phase"
    - duration: 120
      arrivalRate: 50
      name: "Load phase"
    - duration: 60
      arrivalRate: 100
      name: "Stress phase"
    - duration: 30
      arrivalRate: 200
      name: "Peak load phase"
```

### Game Mode Testing Procedures

#### Slots Testing

1. **Basic Functionality**
```bash
# Test slot configuration endpoint
curl http://localhost:3000/api/games/slots/config

# Test slot play (requires authentication)
curl -X POST http://localhost:3000/api/games/slots/play \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"betAmount": 1.0, "lines": 5, "clientSeed": "test_seed_123"}'
```

2. **RTP Verification**
- Run extended test suites to verify 96.5% RTP
- Monitor payout distributions over large sample sizes
- Validate house edge calculations

3. **Provably Fair Verification**
- Test client seed integration
- Verify server seed generation
- Validate outcome verification process

#### Cases Testing

1. **Case Opening**
```bash
# List available cases
curl http://localhost:3000/api/games/cases/list

# Get case details
curl http://localhost:3000/api/games/cases/case_1

# Open case (requires authentication)
curl -X POST http://localhost:3000/api/games/cases/open \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"caseId": "case_1", "clientSeed": "test_seed_123"}'
```

2. **Probability Validation**
- Test weighted random selection
- Verify item drop rates
- Validate 86.5% RTP calculations

#### Contracts Testing

1. **Contract Merging**
```bash
# Get contract probabilities
curl http://localhost:3000/api/games/contract/probabilities

# Execute contract merge (requires authentication)
curl -X POST http://localhost:3000/api/games/contract/merge \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"itemIds": ["item1", "item2", "item3"], "clientSeed": "test_seed_123"}'
```

2. **Value Calculations**
- Test item value assessments
- Verify merge outcome probabilities
- Validate 95% RTP maintenance

#### Upgrades Testing

1. **Upgrade Attempts**
```bash
# Execute upgrade attempt (requires authentication)
curl -X POST http://localhost:3000/api/games/upgrade/attempt \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"inputItemId": "item1", "targetItemId": "item2", "clientSeed": "test_seed_123"}'
```

2. **Success Probability**
- Test value ratio calculations
- Verify upgrade cost assessments
- Validate 75% RTP enforcement

### API Testing

#### Authentication Testing
```bash
# User registration
curl -X POST http://localhost:3000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","email":"test@example.com","password":"password123"}'

# User login
curl -X POST http://localhost:3000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{"identifier":"testuser","password":"password123"}'

# Get user profile (authenticated)
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  http://localhost:3000/api/users/profile
```

#### Marketplace Testing
```bash
# Browse listings
curl http://localhost:3000/api/marketplace/listings

# Create listing (authenticated)
curl -X POST http://localhost:3000/api/marketplace/listings \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"itemId": "item1", "price": 100, "quantity": 1}'

# Purchase item (authenticated)
curl -X POST http://localhost:3000/api/marketplace/purchase \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"listingId": "listing1"}'
```

#### Payment Testing
```bash
# Get payment methods
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  http://localhost:3000/api/payment-methods

# Process payment (authenticated)
curl -X POST http://localhost:3000/api/payments/process \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount": 100, "method": "paypal", "currency": "USD"}'
```

## Monitoring and Health Checks

### Health Endpoints

#### Basic Health Check
```bash
curl http://localhost:3000/health
# Response: {"status":"ok","timestamp":"2024-01-01T00:00:00.000Z"}
```

#### Readiness Probe
```bash
curl http://localhost:3000/health/ready
# Response: {"status":"ready","services":{"database":"connected","redis":"connected"}}
```

#### Detailed Metrics
```bash
curl http://localhost:3000/health/metrics
# Response: Detailed performance metrics and system status
```

### Monitoring Stack

#### Prometheus Metrics
- Request latency and throughput
- Database connection pool status
- Redis cache hit/miss ratios
- Memory and CPU usage

#### Grafana Dashboards
```bash
# Access Grafana (if configured)
open http://localhost:3001
# Default credentials: admin/admin
```

#### Application Metrics
- Game session statistics
- RTP monitoring per game mode
- Anti-cheat system alerts
- Payment processing metrics

### Logging

#### Log Levels
- **ERROR**: System errors and failures
- **WARN**: Warning conditions
- **INFO**: General operational messages
- **DEBUG**: Detailed debugging information

#### Log Aggregation
- Structured JSON logging
- Request/response logging
- Audit trail logging
- Performance metric logging

## Troubleshooting

### Common Issues

#### Database Connection Issues
```bash
# Check MongoDB connection
docker logs mongodb

# Test database connectivity
node -e "require('./src/utils/database').connectDatabase().then(() => console.log('Connected')).catch(console.error)"
```

#### Redis Connection Issues
```bash
# Check Redis status
docker logs redis

# Test Redis connectivity
redis-cli ping
```

#### Port Conflicts
```bash
# Check port usage
lsof -i :3000

# Kill process using port
kill -9 $(lsof -t -i :3000)
```

#### Memory Issues
```bash
# Monitor memory usage
docker stats

# Check Node.js memory usage
ps aux | grep node
```

### Performance Issues

#### High CPU Usage
- Check for infinite loops in game logic
- Monitor database query performance
- Review Socket.io connection handling

#### High Memory Usage
- Check for memory leaks in long-running processes
- Monitor cache sizes
- Review connection pool configurations

#### Slow Response Times
- Check database indexes
- Monitor Redis cache performance
- Review rate limiting configurations

### Game-Specific Issues

#### RTP Drift
- Verify probability configurations
- Check random number generation
- Review balance adjustment algorithms

#### Provably Fair Failures
- Validate seed generation
- Check client verification logic
- Review audit trail integrity

#### Anti-Cheat False Positives
- Adjust sensitivity thresholds
- Review detection algorithms
- Check for legitimate high-frequency play

### Deployment Issues

#### Docker Compose Failures
```bash
# Check container logs
docker-compose logs

# Rebuild containers
docker-compose build --no-cache

# Restart services
docker-compose restart
```

#### SSL/TLS Issues
- Verify certificate validity
- Check certificate chain
- Review nginx configuration

#### Load Balancer Issues
- Verify sticky sessions for Socket.io
- Check health check configurations
- Review load balancing algorithms

### Emergency Procedures

#### Service Unavailability
1. Check health endpoints
2. Review application logs
3. Restart affected services
4. Contact development team if needed

#### Data Corruption
1. Stop all write operations
2. Create database backup
3. Restore from last known good backup
4. Investigate root cause

#### Security Incidents
1. Isolate affected systems
2. Preserve logs and evidence
3. Notify security team
4. Implement temporary countermeasures

---

## Quick Reference

### Development Commands
```bash
npm run dev          # Start development server
npm test            # Run unit tests
npm run test:coverage # Run tests with coverage
npm run lint        # Run linter
npm run build       # Build for production
npm start           # Start production server
```

### Docker Commands
```bash
docker-compose up -d          # Start all services
docker-compose logs          # View logs
docker-compose ps            # Check status
docker-compose restart       # Restart services
docker-compose down          # Stop all services
```

### Health Check Commands
```bash
curl http://localhost:3000/health      # Basic health
curl http://localhost:3000/health/ready # Readiness
curl http://localhost:3000/health/metrics # Metrics
```

### Load Testing
```bash
npm install -g artillery
artillery run load-test.yml
```

This guide provides comprehensive instructions for running and testing the Hoodie Diamond Chance System. For additional support, refer to the project documentation or create an issue in the repository.