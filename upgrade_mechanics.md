# Upgrade Mode Mechanics in Hoodie Diamond

## Overview
The Upgrade mode allows users to attempt upgrading a single NFT item to a higher-value item through a spinning wheel mechanic. Users place one item in the center, select a target higher-value item, and the success percentage is determined by the value ratio. A spinning arrow then determines if the upgrade succeeds, with costs deducted and casino balance maintained through house edge.

## Item System
- **Item Types**: NFT items with dynamic market values in TON/Telegram Stars
- **Value Range**: Items range from 0.1 to thousands of TON/Stars
- **Inventory**: Items acquired from Slots and Cases modes, unlimited storage
- **Upgrade Eligibility**: Only items with value V_in can be upgraded to items with V_target > V_in

## User Interface Mechanics

### Item Placement and Selection
1. User opens Upgrade mode interface
2. Views inventory grid below the upgrade circle
3. Drags one item from inventory into the center circle (input item)
4. Selects a target item from a list of available higher-value items (V_target > V_in)
5. System calculates success percentage based on value ratio
6. Circle displays the success percentage (e.g., 30% success chance)
7. User pays the upgrade cost (deducted from balance)
8. Initiates spin by clicking the spin button

### Circle Mechanics
- The circle is divided into success and failure zones
- Success zone size = success percentage (e.g., 30% of circle is green for success)
- Failure zone = remaining percentage (70% red for failure)
- Visual feedback shows the probability before spinning

## Success Probability Calculation

### Base Formula
Success probability P = (V_in / V_target) * base_multiplier

Where:
- V_in = value of input item
- V_target = value of target item
- base_multiplier = 1.0 (balanced for house edge)

### Adjusted for House Edge
To maintain casino balance, probabilities are capped and adjusted:
- Maximum P = 75% (even for very close value ratios)
- Minimum P = 5% (for extreme value differences)
- Effective P = min(0.75, max(0.05, V_in / V_target))

### Value Ratio Examples
| V_in / V_target Ratio | Success Probability |
|-----------------------|---------------------|
| 0.9 (close values)    | 75%                 |
| 0.5 (moderate)        | 50%                 |
| 0.2 (large gap)       | 20%                 |
| 0.05 (extreme)        | 5%                  |

## Upgrade Costs

### Cost Formula
Cost = V_in * cost_multiplier + fixed_fee

Where:
- cost_multiplier = 0.1 (10% of input value)
- fixed_fee = 1 TON (minimum cost)

### Cost Examples
| V_in (TON) | Cost (TON) |
|------------|------------|
| 1         | 1.1       |
| 10        | 2.0       |
| 100       | 11.0      |
| 1000      | 101.0     |

## Spinning Logic and Success Determination

### Arrow Mechanics
- Arrow starts at random position
- Spins for 3-5 seconds with decreasing speed
- Lands in success or failure zone based on random outcome
- Outcome determined by weighted probability matching the success percentage

### Technical Implementation
- Random number generation: Use cryptographically secure RNG
- Spin animation: CSS transitions with easing
- Result calculation: Compare random value (0-1) against success probability

## Outcomes

### Success
- Input item consumed
- Target item added to inventory
- No additional cost (cost already paid)

### Failure
- Input item consumed (lost)
- No target item gained
- Cost still deducted

## Casino Balance and Expected Value

### House Edge Calculation
Expected value EV = P * V_target + (1-P) * 0 - Cost

Where:
- P = success probability
- V_target = value gained on success
- Cost = upgrade attempt cost

### House Edge Examples
Assuming V_target = 2 * V_in for simplicity:

| V_in | V_target | P | Cost | EV | House Edge |
|------|----------|---|------|----|------------|
| 10  | 20      | 0.5 | 2.0 | 8.0 | 20%       |
| 10  | 20      | 0.75| 2.0 | 13.0| 35%       |
| 100 | 200     | 0.5 | 11.0| 89.0| 11%       |

House edge = (Cost - EV) / Cost

### Balance Maintenance
- Overall house edge targeted at 15-25%
- Adjust cost_multiplier and probability caps to maintain balance
- Monitor upgrade attempts vs successful upgrades for balance verification

## Game Flow
1. User selects input item and places in center
2. Selects target item from available upgrades
3. System calculates and displays success percentage
4. User pays cost, initiates spin
5. Arrow spins and determines outcome
6. Inventory updated, balance adjusted
7. Real-time notifications sent

## Technical Implementation
- Frontend: React component with drag-drop and animation
- Backend: Node.js service for probability calculation and RNG
- Database: MongoDB inventory updates
- Real-time: Socket.io for result notifications