# NODEWORKS — Factory Management Specification

**Status:** Design baseline. Numeric prices, plot dimensions, and tier costs remain balance data to be tuned.

## 1. Factory management overview

Factory Management is the player's headquarters for the industrial site. It is a separate management screen, not a permanent overlay on the node canvas.

It owns four connected areas:
1. **Factory overview:** site identity, level, plot tier, buildable area, used area, free area, active machines, and operational alerts.
2. **Expansion office:** plot upgrades, permits, expansion costs, prerequisites, and purchase history.
3. **Operations:** production summary, machine availability, bottlenecks, paused loads, and maintenance alerts (maintenance mechanics may arrive later).
4. **Finance summary:** current balance, recent income/expenses, operating result, and links to the full ledger.

The Factory Workspace remains the primary place to build and connect production nodes. The Power House remains the dedicated electricity control office. Factory Management links these systems without replacing them.

## 2. Always-visible factory status HUD

A compact status strip remains visible during normal Factory Workspace play.

### Required indicators
- **Balance:** spendable credits after completed transactions.
- **Power consumption:** current total demand in MW.
- **Power generation:** current delivered generation in MW.
- **Power state:** grid import/export, deficit, or surplus.
- **Battery:** state of charge or stored MWh where screen width permits.

Balance and consumption are mandatory and must remain visible on small screens. Secondary indicators may collapse into a compact summary, but must remain one tap away.

### Interaction
- Tapping balance opens Finance / Ledger.
- Tapping consumption or power state opens the Power House.
- Tapping battery opens the Power House battery view.
- HUD values are read-only projections from authoritative simulation and finance state.
- The HUD must not open automatically, cover node connection handles, or become a permanent inspector.
- On mobile, support compact and expanded-on-demand layouts with large touch targets.

## 3. Factory plot and expansion

The factory plot is a persistent buildable boundary. It is distinct from player level, machine upgrades, and research.

Each expansion tier defines:
- Stable tier ID and display name.
- Buildable dimensions or a clearly defined capacity measure.
- Purchase price.
- Player level, permit, mission, or regional prerequisites.
- Optional maximum placement constraints.
- Whether the tier is currently purchasable.

### Purchase flow
1. Player opens Factory Management → Expansion.
2. UI displays current plot, occupied space, remaining space, next tier, cost, and requirements.
3. Player confirms the purchase.
4. Game logic revalidates tier, prerequisites, and available funds.
5. Purchase is atomic: deduct the price once, update the plot tier/capacity, and append a ledger transaction.
6. UI reports success and refreshes the overview.

If any validation fails, balance and plot data remain unchanged. Repeated taps or retries must not double-charge.

### Preservation guarantees
- Existing node IDs, positions, edges, machine settings, inventories, and production state are preserved.
- Expanding the boundary must not move or delete existing machines.
- Existing layouts remain valid after expansion.
- Expansion changes only the available buildable area/capacity and its associated metadata.
- Any future exceptional land rule that could affect an existing layout must be previewed and explicitly confirmed before purchase.

### Example tier ladder

| Tier | Name | Example access |
|---|---|---|
| 1 | Starter Plot | Starting property |
| 2 | Expanded Plot | Early expansion milestone |
| 3 | Industrial Estate | Mid-game level and permit |
| 4 | Industrial Complex | Advanced industrial milestone |
| 5 | Industrial Mega Complex | Late-game regional permit |

Exact dimensions, prices, and unlock levels are content configuration and must be balanced; the table does not establish final values.

## 4. Factory operating reports

The overview should provide concise, actionable summaries rather than flooding the player with logs:
- Production: active, idle, blocked, no-power, no-input, and output-full machine counts.
- Power: generation, demand, imports, exports, battery flow, and unserved demand.
- Logistics: congested links and full buffers.
- Finance: income, operating costs, net operating result, and recent transactions.
- Space: used and remaining plot capacity.

Alerts should explain causes and offer a route to the relevant machine, connection, Power House, or finance screen.

## 5. Boundaries between screens

| Screen | Owns |
|---|---|
| Factory Workspace | Production machines, material logistics, node graph |
| Power House | Generation, batteries, electrical grid, import/export policies |
| Factory Management | Site overview, plot expansion, operating reports |
| Finance / Market | Cash balance, buying/selling, tariffs, ledger |
| Research | Technology projects and research infrastructure |
| Contracts | Delivery obligations, deadlines, rewards, penalties |

Do not duplicate editable controls across screens without a clear source of truth. Other screens may show read-only summaries and deep links.

## 6. Acceptance criteria

- Balance and current power consumption remain visible during Factory Workspace use.
- HUD values match the authoritative ledger and power simulation.
- Opening a detail screen does not permanently consume canvas space.
- Factory expansion checks prerequisites and funds in game logic.
- A failed expansion has no side effects.
- A successful expansion charges exactly once and records one ledger entry.
- Expansion preserves every existing machine, connection, coordinate, setting, inventory, and job.
- The factory overview correctly reports current, used, and available plot capacity.
- All factory management state survives save/reload.
