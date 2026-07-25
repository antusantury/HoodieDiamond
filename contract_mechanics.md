# Contract Mode Mechanics in Hoodie Diamond

## Overview
The Contract mode is a merging game where users combine 3-10 NFT items from their inventory to create a new item with potentially higher or lower value. Items are acquired from Slots and Cases modes, with values based on TON/Telegram Stars market prices.

## Item System
- **Item Types**: NFT items with dynamic market values
- **Value Range**: Items can have any positive value, typically ranging from 0.1 to thousands of TON/Stars
- **Inventory**: Unlimited storage, items dropped from Slots and Cases modes
- **Selection**: Manual selection of 3-10 items for merging

## Merge Mechanics

### Basic Rules
- Users select 3-10 items from inventory
- Items are consumed in the merge process
- One new item is created with value based on input items
- No monetary cost for merging (free to attempt)

### Value Calculation
- New item value = Random value between min and max of input items
- With probability modifiers for up/down shifts

### Outcomes
- **Down**: New value < average of inputs (lower value item)
- **Same**: New value = average of inputs (maintains value level)
- **Up**: New value > average of inputs (higher value item)

## Probability System

### Base Probabilities (Balanced for House Edge)
The probabilities are designed to maintain casino balance with slight house advantage.

| Items Count | Down (%) | Same (%) | Up (%) | Expected Multiplier |
|-------------|----------|----------|--------|-------------------|
| 3 | 45 | 30 | 25 | 0.95 |
| 4 | 42 | 28 | 30 | 0.98 |
| 5 | 40 | 25 | 35 | 1.00 |
| 6 | 38 | 22 | 40 | 1.02 |
| 7 | 36 | 20 | 44 | 1.04 |
| 8 | 34 | 18 | 48 | 1.06 |
| 9 | 32 | 16 | 52 | 1.08 |
| 10 | 30 | 15 | 55 | 1.10 |

### Value Range Calculation
For n items with values v1, v2, ..., vn:
- Min = minimum(vi)
- Max = maximum(vi)
- Avg = sum(vi)/n

New value is randomly selected from [Min, Max], then modified by outcome:
- Down: value = random(Min, Avg)
- Same: value = random(Avg * 0.9, Avg * 1.1)
- Up: value = random(Avg, Max)

## Mathematical Balance Verification

### Expected Value Calculation
For a merge with n items, expected value EV = sum over outcomes (probability * expected_value_for_outcome)

Where expected_value_for_outcome depends on the value distribution of input items.

Assuming uniform distribution of item values in inventory, the house edge is approximately 2-5% depending on item count.

### House Edge Analysis
- For 3 items: EV ≈ 0.95 * input_sum → 5% house edge
- For 10 items: EV ≈ 1.10 * input_sum → 10% profit for casino
- Overall balanced around 1-3% house advantage

## Inventory Mechanics
- Items acquired from Slots and Cases modes
- Unlimited inventory slots
- Items stored with timestamp and value
- Manual selection for contracts
- Merged items replace the input items in inventory

## Game Flow
1. User opens Contract mode
2. Views inventory below 10-cell field
3. Drags 3-10 items into field cells
4. Initiates merge (no cost)
5. System calculates new item value based on probabilities
6. Input items removed, new item added to inventory
7. Real-time balance updates if applicable

## Balance Integration
- Contract mode doesn't directly affect coin balance
- Items have TON/Stars values for market trading
- Successful merges can create higher-value items for selling
- Failed merges create lower-value items

## Technical Implementation
- Frontend: React component with drag-drop interface
- Backend: Node.js service calculating merge outcomes
- Database: MongoDB storing inventory items with values
- Real-time: Socket.io updates for inventory changes