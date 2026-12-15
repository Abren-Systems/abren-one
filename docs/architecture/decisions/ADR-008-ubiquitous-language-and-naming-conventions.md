# ADR-008: Ubiquitous Language and Naming Conventions

## Status

Proposed

> This ADR establishes the convention and the canonical names. The canonical
> names are agreed here first; renames then land as bounded slices. The
> **finance** renames (`Account` → `GLAccount`, `AccountType` → `GLAccountType`)
> and the **inventory** enum renames (`TransactionType` → `StockTransactionType`,
> `TransactionStatus` → `StockTransactionStatus`) are **applied**. The remaining
> map entries (`programs`) are not yet applied.

## Context

Naming clarity is a long-lived-product concern, not cosmetic. Abren One is a
domain-oriented modular monolith whose bounded contexts share a single
vocabulary. When a bare, generic noun is used as a domain identifier, the same
word ends up meaning different things at the seams — and that ambiguity is
exactly where a system rots as it matures.

Three concrete instances were verified in the current code:

1. **Finance `Account`** (`finance/models/account.py`) is a *Chart-of-Accounts /
   general-ledger* account (it carries `account_type` — asset/liability/equity/
   revenue/expense). But the class, DB table (`finance_account`), frontend type
   (`Account`), and URL (`/finance/accounts/`) all use the generic "Account".
   No bank/cash-account concept exists yet, but NGO donor-compliance reporting
   makes cash/bank account tracking inevitable — at which point `Account`
   becomes ambiguous.
2. **Inventory `Item`** (`inventory/models/item.py`) looked like a second
   instance, but on inspection it is **not**: it is the *catalogue master* of a
   stock-tracked good **or supply** (`ItemType` is `{CONSUMABLE, DURABLE_ASSET,
   RELIEF_GOOD}`), and procurement's line items (`RequisitionItem`,
   `PurchaseOrderItem`, `GoodsReceiptItem`) are a different, already-qualified
   concept — a `RequisitionItem` is free text and does **not** reference the
   inventory `Item`. There is no bare-`Item` clash, and no *accurate* qualifier
   exists (`StockItem` misdescribes non-stock items). This case is what forced
   rule 2 below to be a test rather than a blanket rule.
3. **Programs `Activity`** (`programs/models/activity.py`) is a project task, but
   "activity" is already overloaded (activity logs, audit activity).

The root cause is that there is no ubiquitous-language discipline: the
[domain glossary](../../product/domain-glossary.md) omits whole contexts
(inventory, procurement, beneficiaries) and never defines `Account` itself, and
no naming convention exists (ADRs 001–007 are architectural only).

## Decision

Adopt a **glossary-first naming discipline** with the following rules, and
record the canonical names that result.

### Naming rules

1. **Glossary-first.** Every entity, enum, and value object name must correspond
   to a term defined in the domain glossary. Add the term *before* naming code.
2. **Qualify a generic noun only when it earns it.** Apply a two-part test
   before qualifying:
   - **(a)** a plausible clash with a *different* concept exists in another
     bounded context, **and**
   - **(b)** an *accurate* qualifier exists that does not misdescribe the
     concept.

   When both hold, prefix the noun with the disambiguating domain concept
   (`GLAccount` — it is a general-ledger account, not a bank account). When
   either fails — no real clash, or no honest qualifier — **keep the bare noun**
   and let the bounded context disambiguate (`Item` stays `Item`; `StockItem`
   would be wrong because items may be consumables, durable assets, or relief
   goods). Prefer context to disambiguate; qualify only to resolve a genuine
   clash.
3. **The qualifier is the disambiguating concept, not the module name.**
   `PurchaseOrder` is correct ("purchase" qualifies "order");
   `ProcurementPurchaseOrder` is redundant.
4. **One term per concept, one concept per term.** No synonyms for the same
   concept across modules; no homonyms for different concepts.
5. **Children inherit the root qualifier.** Where a root is qualified, its
   related types and children inherit the qualifier (`GLAccount` ->
   `GLAccountType`). Where a root is kept bare (`Item`), its children stay
   bare too (`ItemCategory`, `ItemBatch`, `ItemType`).
6. **Enums and value objects qualify like their subject.** `GLAccountType`,
   `StockTransactionStatus`.
7. **One name across all layers.** Model class, DTO, serializer, API resource,
   frontend type, and DB-table intent stay aligned with the canonical term.
8. **Slice a module only when it earns a second sub-domain.** Module internals
   live flat (`module/domain|application|interfaces/`) until the module contains
   *two or more genuinely distinct sub-domains*, at which point each becomes an
   internal slice (`module/<slice>/domain|application|interfaces/`). A sub-domain
   qualifies only if it has its own model cluster, its own use cases, and a
   vocabulary that is meaningfully separate from the rest of the module. Naming
   alone does not trigger a slice: a qualified name (`GLAccount`) stays in the
   flat layout. Slicing is a *layout* change, not a *boundary* change —
   cross-module access is still governed solely by `public.py` — so it should be
   taken only when the second sub-domain is real, because it forces coordinated
   edits to the per-module `import-linter` layer contracts and the architecture
   tests. **Applied here:** Finance is *not* sliced into `finance/gl/…` today,
   because Finance *is* the general ledger and has no second sub-domain yet. When
   budgeting, funding-restriction controls, or FX land as first-class sub-domains,
   re-evaluate under this rule.

### Naming Map

Entities renamed to (or slated for) a domain-qualified term:

| Module | Current name | Canonical name | Status | Rationale |
|--------|--------------|-----------------|--------|-----------|
| finance | `Account` | `GLAccount` | Applied | It is a general-ledger (chart-of-accounts) account; disambiguates from a future bank/cash account (rule 2). |
| finance | `AccountType` | `GLAccountType` | Applied | Qualifies like its subject (rule 6). |
| inventory | `TransactionType` | `StockTransactionType` | Applied | Its subject `StockTransaction` is already qualified, so the enum inherits the qualifier (rules 5–6); "Transaction" alone clashes with financial transactions. |
| inventory | `TransactionStatus` | `StockTransactionStatus` | Applied | Inherits the qualifier from `StockTransaction` (rules 5–6). |
| programs | `Activity` | `ProjectActivity` | Pending | It is a task *within a project*; disambiguates from activity logs (rule 2). |
| programs | `ActivityStatus` | `ProjectActivityStatus` | Pending | Qualifies like its subject (rule 6). |

Entities reviewed and intentionally **kept** (already domain-qualified, or
retained because rule 2's test fails — no genuine clash or no honest
qualifier):

| Module | Names kept |
|--------|------------|
| organizations | `Organization`, `Branch`, `Department`, `Membership` |
| programs | `Program`, `Project` |
| fundraising | `Donor`, `Grant`, `Donation` |
| procurement | `Vendor`, `PurchaseRequisition`, `RequisitionItem`, `PurchaseOrder`, `PurchaseOrderItem`, `GoodsReceiptNote`, `GoodsReceiptItem`, `OrderLineAllocation` |
| finance | `JournalEntry`, `JournalLine` |
| inventory | `Item`, `ItemCategory`, `ItemBatch`, `ItemType`, `Warehouse`, `StorageLocation`, `StockBalance`, `StockLedgerEntry`, `StockTransaction` |
| beneficiaries | `Beneficiary`, `ServiceDelivery` |

### Open review item (not a rename)

`StockTransaction` and `StockLedgerEntry` are conceptually close. This is a
model-overlap question to settle separately; it is recorded here only so it is
not lost, and is out of scope for this ADR.

## Alternatives Considered

### Rename everything immediately (rejected for now)

Apply the renames to code, migrations, API schema, and frontend in one pass.
Highest clarity, but a high blast radius taken before the canonical names are
agreed. Rejected in favour of agreeing the language first, then renaming as
bounded slices.

### Keep the code names, document only (rejected)

Complete the glossary and add notes without touching identifiers. Zero risk, but
it leaves the actual ambiguity in the code — the thing this ADR exists to fix.

## Consequences

### Positive

- The codebase names mean one thing, everywhere, and are anchored in a single
  glossary — the foundation for a product that evolves without eroding meaning.
- Future generic nouns have a rule to follow rather than a precedent to copy.
- The naming map makes the (deferred) rename work explicit and reviewable.

### Negative / Deferred

- The **finance** and **inventory** renames are applied. The remaining map
  entry (`programs`) is **not yet applied**; until it is, code and this ADR
  deliberately disagree, and the map is the source of truth for the target
  state.
- Renaming touches API contracts (URLs, serialized fields, `openapi.d.ts`) and
  the frontend, so each rename must land as its own coordinated slice with the
  API types regenerated. Django model/table renames require migrations.
- `Program` vs `Project` and the `Stock*` family were kept; if the qualifier
  conventions prove insufficient later, they can be revisited under this ADR.
