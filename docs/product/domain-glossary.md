# Domain Glossary

Key domain terms used throughout Abren One.

## Organizational Concepts

| Term | Definition |
| ------ | ----------- |
| **Organization** | A registered NGO or entity that operates as a tenant within Abren One. The top-level boundary for data isolation. |
| **Branch** | A geographic or operational subdivision of an organization. |
| **Department** | A functional subdivision within a branch (e.g., Finance, Programs). |
| **Membership** | The relationship between a user and an organization, including status (active, suspended, revoked) and role. |
| **Tenant** | Synonymous with Organization in a data-isolation context. Every tenant-scoped record belongs to exactly one organization. |

## Program Concepts

| Term | Definition |
| ------ | ----------- |
| **Program** | A long-running initiative that groups related projects toward a common goal. |
| **Project** | A time-bound effort within a program, with defined deliverables and resources. |
| **Project Activity** | A specific task or work item within a project. |

## Identity & Access

| Term | Definition |
| ------ | ----------- |
| **User** | A global identity in the system. A user can belong to multiple organizations. |
| **Actor** | The entity performing an operation — may be a user, system process, integration, or administrator. |
| **ExecutionContext** | A trusted dataclass carrying the verified actor identity, organization context, and correlation ID for a business operation. |
| **Active organization** | The organization a user has selected as their working context for the current session/request. |

## Architecture Terms

| Term | Definition |
| ------ | ----------- |
| **Module** | A self-contained business capability (e.g., organizations, programs, fundraising). |
| **Platform** | Cross-cutting infrastructure capabilities shared across modules (identity, tenancy, authorization, audit, common). |
| **Integration** | An adapter connecting Abren One to an external system. |
| **public.py** | The single file through which a module exposes capabilities to other modules. |
| **Command** | A state-changing application operation. |
| **Query** | A read-only application operation. |
| **DTO** | Data Transfer Object — a frozen dataclass used to pass data across boundaries without leaking model internals. |

## Financial Concepts

| Term | Definition |
| ------ | ----------- |
| **Base Currency** | The organization-wide default ISO 4217 currency (`Organization.base_currency`, `ETB` by default). A default and reporting label — never a conversion engine. |
| **Transaction Currency** | The explicit ISO 4217 currency carried by an individual financial record. |
| **Fiscal Year** | The organization's 12-month reporting year, configured by a start month/day (default Ethiopian fiscal year, 8 July → 7 July). |
| **Fiscal Period** | A monthly subdivision of a fiscal year, anchored to the fiscal-year start day. |
| **Closed Period** | A fiscal period locked for an organization: journal entries cannot be posted into it. Corrections are made by posting an adjusting entry into an open period. Closing and reopening are recorded as audit events. |
| **Journal Entry** | A balanced, immutable record of a financial transaction (debits equal credits). |
| **Restricted Funding** | Donor funds that must be spent on a specific purpose or project. |
| **Chart of Accounts** | The structured list of accounts used to classify financial transactions. |
| **GL Account** | A single general-ledger account within the Chart of Accounts, classified by type (asset, liability, equity, revenue, expense). The unit a journal line posts to. Distinct from a bank/cash account. |
| **Reversal Entry** | A corrective journal entry that offsets an erroneous posted entry — posted entries are never silently rewritten. |

## Inventory Concepts

| Term | Definition |
| ------ | ----------- |
| **Item** | The catalogue master of a good, supply, or service the organization can stock, consume, or deliver (e.g. consumable, durable asset, relief good). Distinct from a document line item. |
| **Item Category** | A classification grouping for inventory items. |
| **Item Batch** | A tracked lot of a single inventory item, used where batch or expiry tracking is required. |
| **Warehouse** | A physical storage facility belonging to an organization. |
| **Storage Location** | A specific bin or location within a warehouse. |
| **Stock Balance** | The current on-hand quantity of an inventory item at a location. |
| **Stock Ledger Entry** | An immutable, append-only record of a stock movement. |
| **Stock Transaction** | A recorded stock movement event (receipt, issue, transfer, adjustment, write-off). |

## Procurement Concepts

| Term | Definition |
| ------ | ----------- |
| **Vendor** | An external supplier from which goods or services are procured. |
| **Purchase Requisition** | An internal request to procure goods or services, subject to authorization. |
| **Requisition Item** | A line on a purchase requisition specifying a quantity of an item. |
| **Purchase Order** | A formal order issued to a vendor following an approved requisition. |
| **Purchase Order Item** | A line on a purchase order specifying a quantity and price of an item. |
| **Goods Receipt Note** | A record of goods received against a purchase order, subject to inspection. |
| **Goods Receipt Item** | A line on a goods receipt note, linked to a purchase order item. |
| **Order Line Allocation** | A quantity-tracked link tracing a requisition item to a purchase order item. |

## Beneficiary Concepts

| Term | Definition |
| ------ | ----------- |
| **Beneficiary** | An individual or household that receives services from the organization. |
| **Service Delivery** | A record of a specific service provided to a beneficiary. |
