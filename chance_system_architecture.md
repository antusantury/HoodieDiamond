# Chance System Architecture for Hoodie Diamond

## Executive Summary

The Chance System is the core random number generation and probability management engine for Hoodie Diamond, ensuring fair, secure, and balanced gameplay across all game modes (Slots, Cases, Contract, Upgrade). The system implements cryptographically secure RNG, maintains targeted house edges, includes comprehensive anti-cheat measures, and features dynamic probability adjustments based on player balance to optimize player retention while protecting casino profitability.

## Core Components

### 1. Cryptographically Secure RNG Engine

#### Implementation
- **Technology**: Node.js `crypto.randomBytes()` for cryptographically secure random number generation
- **Architecture**: Server-side only, no client-side RNG
- **Seed Management**: Server-generated seeds with client-provided nonces for provably fair verification
- **Randomness Quality**: FIPS 140-2 compliant, entropy from system sources

#### Key Features
- Generates uniform random numbers in range [0, 1) with 64-bit precision
- Supports multiple output formats: integers, floats, weighted selections
- Audit trail for all random generations with timestamp and context
- Rate limiting: Maximum 1000 RNG calls per minute per user

#### Security Measures
- Server authoritative: All game outcomes determined server-side
- No predictable patterns: Each RNG call is independent
- Memory clearing: Sensitive random data cleared after use
- Monitoring: Alerts for unusual RNG patterns

### 2. Probability Balancing Engine

#### House Edge Targets
| Game Mode | Target House Edge | Implementation Notes |
|-----------|-------------------|---------------------|
| Slots | 3-5% | Reel combination payouts with slight disadvantage |
| Cases | 5-8% | Item value vs case cost differential |
| Contract | 2-5% | Merge outcome expectations with item count scaling |
| Upgrade | 15-25% | Success probability capping and cost structure |

#### Dynamic Adjustment System
- **Balance Thresholds**:
  - High Balance: >500 TON (reduce win probabilities by 5-15%)
  - Low Balance: <50 TON (increase win probabilities by 2-8%)
  - Normal Balance: 50-500 TON (standard probabilities)

- **Adjustment Formula**:
  ```
  adjusted_probability = base_probability * (1 + adjustment_factor)
  ```
  Where adjustment_factor is calculated based on balance tiers and game mode sensitivity.

#### Mathematical Verification
- Expected value calculations for each game mode
- Statistical analysis of outcomes over time
- A/B testing framework for probability tuning
- Real-time monitoring of house edge performance

### 3. Anti-Cheat System

#### Server-Authoritative Logic
- All game logic executes on server
- Client sends requests, server validates and responds
- No client-side prediction for final outcomes
- State synchronization via Socket.io with validation

#### Rate Limiting
- Per-user limits: 10 actions per second, 1000 per hour
- Per-IP limits: 50 concurrent connections
- Burst protection: Token bucket algorithm
- Progressive delays for excessive requests

#### Pattern Analysis
- Win/loss streak monitoring (alerts for >10 consecutive wins)
- Bet pattern analysis (detects predictable sequences)
- Time-based analysis (unusual play timing)
- Multi-account detection via IP/behavior clustering

#### Fraud Detection
- Machine learning models for suspicious behavior
- Manual review queue for high-risk actions
- Account freezing for confirmed cheating
- Integration with external fraud databases

### 4. Dynamic Probability Adjustments

#### Balance-Based Modifications
- **Profit Draining (High Balance)**:
  - Reduces win probabilities across all modes
  - Increases house edge by 2-5% for balances >500 TON
  - Gradual scaling: 1% reduction per 100 TON above threshold

- **Recovery Allowance (Low Balance)**:
  - Slightly increases win probabilities for struggling players
  - Reduces house edge by 1-3% for balances <50 TON
  - Temporary boost: Resets after successful recovery

#### Implementation
```javascript
function calculateAdjustedProbability(baseProb, userBalance, gameMode) {
  let adjustment = 0;

  if (userBalance > 500) {
    // Drain profits: reduce probability
    adjustment = Math.min(-0.05, -(userBalance - 500) * 0.001);
  } else if (userBalance < 50) {
    // Allow recovery: increase probability
    adjustment = Math.min(0.08, (50 - userBalance) * 0.002);
  }

  // Game mode sensitivity
  const sensitivity = {
    'slots': 1.0,
    'cases': 0.8,
    'contract': 0.6,
    'upgrade': 1.2
  };

  return Math.max(0.01, Math.min(0.99, baseProb * (1 + adjustment * sensitivity[gameMode])));
}
```

## Game Mode Integration

### Slots Integration
- RNG generates reel positions (3x5 grid)
- Probability engine calculates payout multipliers
- Dynamic adjustment affects symbol frequency
- Anti-cheat validates bet amounts and timing

### Cases Integration
- Weighted random selection from item pools
- Probability balancing ensures case cost > expected item value
- Dynamic adjustments modify drop rates for rare items
- Rate limiting prevents case opening spam

### Contract Integration
- RNG determines outcome (down/same/up)
- Probability engine uses item count for outcome weights
- Dynamic adjustments favor "up" outcomes for low-balance players
- Server validates item ownership and values

### Upgrade Integration
- RNG generates spin result (success/failure)
- Probability calculation based on value ratio with caps
- Dynamic adjustments increase success rates for low balance
- Cost validation and balance deduction

## Data Flows

### Game Session Flow
1. Client sends game request with bet/item data
2. Server validates user authentication and balance
3. Anti-cheat system checks for suspicious patterns
4. RNG engine generates random outcome
5. Probability engine applies balance-based adjustments
6. Game logic calculates result and balance changes
7. Database updates user balance and game session
8. Audit trail logs all random generations
9. Real-time notification sent to client via Socket.io

### Balance Update Flow
1. Dynamic adjustment engine queries current balance
2. Calculates adjustment factor based on thresholds
3. Modifies base probabilities for current game
4. Applies adjusted probabilities to RNG outcome
5. Updates balance based on result
6. Logs adjustment in audit trail

## API Endpoints

### Core Chance System Endpoints

#### POST /api/chance/generate-seed
- Generates provably fair seed for client verification
- Returns: seed_hash, nonce_required
- Rate limit: 10/minute

#### POST /api/chance/validate-outcome
- Client verification of game outcomes
- Parameters: game_session_id, client_seed, server_seed
- Returns: verification_result, expected_outcome

#### GET /api/chance/probabilities
- Returns current probability tables for transparency
- Parameters: game_mode, user_balance (optional)
- Returns: probability_matrix, house_edge

#### POST /api/games/slots/play
- Executes slot game with RNG
- Parameters: bet_amount, lines
- Returns: reel_positions, payout, new_balance

#### POST /api/games/cases/open
- Opens case with weighted random selection
- Parameters: case_type
- Returns: item_won, new_balance

#### POST /api/games/contract/merge
- Executes contract merge with probability outcomes
- Parameters: item_ids[]
- Returns: result_item, outcome_type

#### POST /api/games/upgrade/attempt
- Executes upgrade attempt with success probability
- Parameters: input_item_id, target_item_id
- Returns: success, new_balance, inventory_update

## Database Schemas

### GameSessions Collection
```javascript
{
  _id: ObjectId,
  user_id: ObjectId,
  game_mode: String, // 'slots', 'cases', 'contract', 'upgrade'
  session_id: String, // unique session identifier
  bet_amount: Number,
  outcome: Object, // game-specific outcome data
  random_seed: String, // server seed used
  client_seed: String, // client-provided seed (optional)
  adjusted_probability: Number, // final probability after adjustments
  balance_before: Number,
  balance_after: Number,
  house_edge_applied: Number,
  timestamp: Date,
  ip_address: String,
  user_agent: String
}
```

### ChanceAudit Collection
```javascript
{
  _id: ObjectId,
  user_id: ObjectId,
  action_type: String, // 'rng_generation', 'probability_adjustment', 'outcome_verification'
  random_value: Number, // the random number generated
  seed_used: String,
  context: Object, // game context, balance, etc.
  adjustment_applied: Number, // dynamic adjustment factor
  timestamp: Date,
  verified: Boolean // for provably fair verification
}
```

### ProbabilityConfigurations Collection
```javascript
{
  _id: ObjectId,
  game_mode: String,
  version: Number,
  base_probabilities: Object, // base probability tables
  house_edge_target: Number,
  adjustment_rules: Object, // balance-based adjustment formulas
  active: Boolean,
  created_at: Date,
  updated_at: Date
}
```

## Security Measures

### Provably Fair Mechanics
- Server generates seed, client provides nonce
- SHA-256 hashing for outcome verification
- Public audit API for third-party verification
- Blockchain integration for immutable audit trails (future)

### Audit Trails
- All RNG generations logged with full context
- Balance changes tracked with adjustment factors
- User actions logged with IP and timestamp
- Retention: 7 years for financial records

### Compliance Considerations
- **GDPR**: User data minimization, consent management
- **AML/KYC**: Integration with verification systems
- **Responsible Gaming**: Loss limits, self-exclusion
- **Regulatory Reporting**: Monthly house edge reports
- **Age Verification**: 18+ requirement enforcement

### Encryption and Access Control
- All data encrypted at rest and in transit
- JWT authentication with role-based access
- API rate limiting and DDoS protection
- Database access restricted to service accounts

## Scalability Considerations

### High Concurrency Design
- Horizontal scaling with load balancers
- Redis caching for probability tables and user balances
- Database sharding by user_id for game sessions
- Async processing for non-critical audit logging

### Performance Optimization
- RNG batch generation for multiple outcomes
- Probability pre-calculation and caching
- Connection pooling for database operations
- CDN for static probability data

### Monitoring and Alerting
- Real-time dashboards for house edge tracking
- Alerts for unusual win rates or system anomalies
- Performance metrics: latency <100ms for game outcomes
- Auto-scaling triggers based on concurrent users

## Implementation Roadmap

### Phase 1: Core RNG Engine
- Implement crypto-secure RNG service
- Basic probability engine with static tables
- Database schemas for audit trails
- Unit tests for randomness quality

### Phase 2: Game Integration
- Integrate with Slots mode
- Add Cases probability logic
- Implement Contract and Upgrade mechanics
- End-to-end testing for each game mode

### Phase 3: Advanced Features
- Dynamic probability adjustments
- Anti-cheat pattern analysis
- Provably fair verification system
- Performance optimization and scaling

### Phase 4: Security and Compliance
- Security audit and penetration testing
- Compliance implementation (KYC, AML)
- Monitoring and alerting setup
- Production deployment and monitoring

## Risk Assessment

### Technical Risks
- **RNG Quality**: Mitigated by using crypto.randomBytes and regular entropy testing
- **Performance Bottlenecks**: Addressed through caching and horizontal scaling
- **Data Integrity**: Database transactions and audit trails ensure consistency

### Security Risks
- **Cheating Attempts**: Server-authoritative design and pattern analysis
- **Data Breaches**: Encryption, access controls, and regular audits
- **DDoS Attacks**: Rate limiting and CDN protection

### Business Risks
- **House Edge Drift**: Real-time monitoring and automatic adjustments
- **Regulatory Changes**: Compliance framework allows quick adaptation
- **Player Trust**: Provably fair system and transparent probability disclosure

This comprehensive Chance System architecture ensures fair, secure, and engaging gameplay while maintaining casino profitability and regulatory compliance.