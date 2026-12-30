import uuid
from datetime import date, timedelta
from decimal import Decimal

import pytest
from django.apps import apps

from abren_one.modules.inventory.application.commands.create_item import (
    CreateItemInput,
)
from abren_one.modules.inventory.application.commands.create_item import (
    execute as create_item,
)
from abren_one.modules.inventory.application.commands.create_item_batch import (
    CreateItemBatchInput,
)
from abren_one.modules.inventory.application.commands.create_item_batch import (
    execute as create_item_batch,
)
from abren_one.modules.inventory.application.commands.create_item_category import (
    CreateItemCategoryInput,
)
from abren_one.modules.inventory.application.commands.create_item_category import (
    execute as create_item_category,
)
from abren_one.modules.inventory.application.commands.create_storage_location import (
    CreateStorageLocationInput,
)
from abren_one.modules.inventory.application.commands.create_storage_location import (
    execute as create_storage_location,
)
from abren_one.modules.inventory.application.commands.create_warehouse import (
    CreateWarehouseInput,
)
from abren_one.modules.inventory.application.commands.create_warehouse import (
    execute as create_warehouse,
)
from abren_one.modules.inventory.application.commands.update_item import (
    UpdateItemInput,
)
from abren_one.modules.inventory.application.commands.update_item import (
    execute as update_item,
)
from abren_one.modules.inventory.application.commands.update_warehouse import (
    UpdateWarehouseInput,
)
from abren_one.modules.inventory.application.commands.update_warehouse import (
    execute as update_warehouse,
)
from abren_one.modules.inventory.domain.exceptions import (
    CategoryNotFoundError,
    InventoryError,
    ItemNotFoundError,
    OrganizationMismatchError,
    WarehouseNotFoundError,
)
from abren_one.modules.inventory.domain.value_objects import (
    ItemType,
    WarehouseType,
)
from abren_one.modules.inventory.models import (
    Item,
    ItemBatch,
    ItemCategory,
    StorageLocation,
    Warehouse,
)
from abren_one.modules.organizations.public import (
    CreateBranchInput,
    CreateOrganizationInput,
    create_branch,
    create_organization,
)
from abren_one.platform.audit.models import AuditEvent
from abren_one.platform.common.context import ActorType, ExecutionContext


@pytest.fixture
def org_context() -> tuple[uuid.UUID, ExecutionContext]:
    actor_id = uuid.uuid4()
    corr_id = uuid.uuid4()
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=corr_id,
    )
    org_res = create_organization(
        CreateOrganizationInput(
            context=init_ctx,
            name=f"Relief Inventory NGO {uuid.uuid4().hex[:6]}",
            slug=f"relief-inv-{uuid.uuid4().hex[:6]}",
        )
    )
    ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=actor_id,
        organization_id=org_res.organization_id,
        correlation_id=corr_id,
        actor_role="admin",
    )
    return org_res.organization_id, ctx


def _no_org_ctx() -> ExecutionContext:
    return ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=uuid.uuid4(),
        organization_id=None,
        correlation_id=uuid.uuid4(),
        actor_role="admin",
    )


def _no_actor_ctx(organization_id: uuid.UUID) -> ExecutionContext:
    return ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=None,
        organization_id=organization_id,
        correlation_id=uuid.uuid4(),
        actor_role="admin",
    )


def _second_org_context() -> ExecutionContext:
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=uuid.uuid4(),
    )
    org_res = create_organization(
        CreateOrganizationInput(
            context=init_ctx,
            name=f"Secondary NGO {uuid.uuid4().hex[:6]}",
            slug=f"secondary-{uuid.uuid4().hex[:6]}",
        )
    )
    return ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=uuid.uuid4(),
        organization_id=org_res.organization_id,
        correlation_id=uuid.uuid4(),
        actor_role="admin",
    )


@pytest.mark.django_db
class TestItemCategoryCommands:
    def test_create_category_success(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        res = create_item_category(
            CreateItemCategoryInput(
                context=ctx,
                name="Medical Supplies",
                code="MED",
                description="Medicines and clinical tools",
            )
        )
        assert res.name == "Medical Supplies"
        assert res.code == "MED"
        assert res.parent_id is None

        cat = ItemCategory.objects.get(id=res.category_id)
        assert cat.organization_id == org_id

        # Subcategory
        sub_res = create_item_category(
            CreateItemCategoryInput(
                context=ctx,
                name="Vaccines & Cold Chain",
                code="MED-VAC",
                parent_id=res.category_id,
            )
        )
        assert sub_res.parent_id == res.category_id

        # Audit event recorded
        audit = AuditEvent.objects.filter(
            organization_id=org_id,
            action="inventory.category.created",
            target_id=res.category_id,
        ).first()
        assert audit is not None

    def test_duplicate_category_code_fails(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        create_item_category(CreateItemCategoryInput(context=ctx, name="Food", code="FOOD"))
        with pytest.raises(InventoryError, match="already exists"):
            create_item_category(CreateItemCategoryInput(context=ctx, name="Food 2", code="FOOD"))


@pytest.mark.django_db
class TestItemCommands:
    def test_create_and_update_item(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        cat = create_item_category(CreateItemCategoryInput(context=ctx, name="Nutrition", code="NUT"))

        res = create_item(
            CreateItemInput(
                context=ctx,
                category_id=cat.category_id,
                item_code="NUT-PLUMPY-01",
                name="Plumpy'Nut Therapeutic Food",
                description="Ready-to-use therapeutic food",
                unit_of_measure="boxes",
                item_type=ItemType.CONSUMABLE.value,
                track_batches=True,
                track_expiry=True,
                reorder_threshold=Decimal("50.00"),
                default_unit_cost=Decimal("45.00"),
            )
        )
        assert res.item_code == "NUT-PLUMPY-01"
        assert res.name == "Plumpy'Nut Therapeutic Food"
        assert res.is_active is True

        item = Item.objects.get(id=res.item_id)
        assert item.organization_id == org_id
        assert item.track_batches is True
        assert item.track_expiry is True

        # Update item
        up_res = update_item(
            UpdateItemInput(
                context=ctx,
                item_id=res.item_id,
                name="Plumpy'Nut 150-sachet Box",
                reorder_threshold=Decimal("100.00"),
            )
        )
        assert up_res.name == "Plumpy'Nut 150-sachet Box"
        item.refresh_from_db()
        assert item.name == "Plumpy'Nut 150-sachet Box"
        assert item.reorder_threshold == Decimal("100.00")

    def test_duplicate_item_code_fails(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        cat = create_item_category(CreateItemCategoryInput(context=ctx, name="Stationery", code="STAT"))
        create_item(
            CreateItemInput(
                context=ctx,
                category_id=cat.category_id,
                item_code="STAT-NOTE-01",
                name="Notebooks",
            )
        )
        with pytest.raises(InventoryError, match="already exists"):
            create_item(
                CreateItemInput(
                    context=ctx,
                    category_id=cat.category_id,
                    item_code="STAT-NOTE-01",
                    name="Duplicate Notebooks",
                )
            )

    def test_create_item_with_foreign_org_category_fails(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        _, ctx = org_context

        # Create Org B category
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org_b = create_organization(
            CreateOrganizationInput(
                context=init_ctx,
                name="Org B",
                slug=f"org-b-{uuid.uuid4().hex[:6]}",
            )
        )
        ctx_b = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org_b.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        cat_b = create_item_category(CreateItemCategoryInput(context=ctx_b, name="Org B Cat", code="CATB"))

        with pytest.raises(OrganizationMismatchError):
            create_item(
                CreateItemInput(
                    context=ctx,
                    category_id=cat_b.category_id,
                    item_code="ITEM-A",
                    name="Item in Org A",
                )
            )


@pytest.mark.django_db
class TestWarehouseCommands:
    def test_create_and_update_warehouse(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        branch = create_branch(
            CreateBranchInput(
                context=ctx,
                name="Addis Ababa Regional Office",
                code="ADD-REG",
            )
        )

        res = create_warehouse(
            CreateWarehouseInput(
                context=ctx,
                name="Addis Central Logistics Hub",
                code="WH-ADD-01",
                warehouse_type=WarehouseType.CENTRAL.value,
                branch_id=branch.branch_id,
                address="Bole Subcity, Addis Ababa",
            )
        )
        assert res.name == "Addis Central Logistics Hub"
        assert res.code == "WH-ADD-01"
        assert res.warehouse_type == WarehouseType.CENTRAL.value

        wh = Warehouse.objects.get(id=res.warehouse_id)
        assert wh.organization_id == org_id
        assert wh.branch_id == branch.branch_id

        # Update warehouse
        up_res = update_warehouse(
            UpdateWarehouseInput(
                context=ctx,
                warehouse_id=res.warehouse_id,
                name="Addis Central Logistics Hub (Expanded)",
            )
        )
        assert up_res.name == "Addis Central Logistics Hub (Expanded)"

    def test_warehouse_with_invalid_branch_fails(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(InventoryError, match="Referenced branch does not belong"):
            create_warehouse(
                CreateWarehouseInput(
                    context=ctx,
                    name="Invalid Warehouse",
                    code="WH-INV",
                    branch_id=uuid.uuid4(),
                )
            )

    def test_create_storage_location(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        wh_res = create_warehouse(CreateWarehouseInput(context=ctx, name="Main Depot", code="WH-MAIN"))

        loc_res = create_storage_location(
            CreateStorageLocationInput(
                context=ctx,
                warehouse_id=wh_res.warehouse_id,
                name="Cold Room 1",
                code="COLD-01",
            )
        )
        assert loc_res.name == "Cold Room 1"
        assert loc_res.code == "COLD-01"

        loc = StorageLocation.objects.get(id=loc_res.location_id)
        assert loc.warehouse_id == wh_res.warehouse_id

        # Duplicate location code within the same warehouse fails
        with pytest.raises(InventoryError, match="already exists"):
            create_storage_location(
                CreateStorageLocationInput(
                    context=ctx,
                    warehouse_id=wh_res.warehouse_id,
                    name="Cold Room Duplicate",
                    code="COLD-01",
                )
            )


@pytest.mark.django_db
class TestItemBatchCommands:
    def test_create_batch(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        cat = create_item_category(CreateItemCategoryInput(context=ctx, name="Medicine", code="MED-DRUG"))
        item_res = create_item(
            CreateItemInput(
                context=ctx,
                category_id=cat.category_id,
                item_code="AMOX-500",
                name="Amoxicillin 500mg",
                track_batches=True,
                track_expiry=True,
            )
        )

        today = date.today()
        exp = today + timedelta(days=365)
        batch_res = create_item_batch(
            CreateItemBatchInput(
                context=ctx,
                item_id=item_res.item_id,
                batch_number="LOT-2026-X1",
                manufacture_date=today,
                expiry_date=exp,
            )
        )
        assert batch_res.batch_number == "LOT-2026-X1"
        assert batch_res.expiry_date == exp

        batch = ItemBatch.objects.get(id=batch_res.batch_id)
        assert batch.organization_id == org_id
        assert batch.item_id == item_res.item_id

        # Duplicate batch number for same item fails
        with pytest.raises(InventoryError, match="already exists"):
            create_item_batch(
                CreateItemBatchInput(
                    context=ctx,
                    item_id=item_res.item_id,
                    batch_number="LOT-2026-X1",
                )
            )

        # Expiry date before manufacture date fails
        with pytest.raises(InventoryError, match="expiry date cannot be earlier"):
            create_item_batch(
                CreateItemBatchInput(
                    context=ctx,
                    item_id=item_res.item_id,
                    batch_number="LOT-INVALID-DATE",
                    manufacture_date=today,
                    expiry_date=today - timedelta(days=1),
                )
            )


@pytest.mark.django_db
class TestCreateItemCategoryBranches:
    """Covers every guard branch of the item-category creation command."""

    def test_org_context_required(self):
        with pytest.raises(InventoryError, match="Organization context is required"):
            create_item_category(CreateItemCategoryInput(context=_no_org_ctx(), name="X", code="X"))

    def test_actor_id_required(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, _ = org_context
        with pytest.raises(InventoryError, match="Actor ID is required"):
            create_item_category(CreateItemCategoryInput(context=_no_actor_ctx(org_id), name="X", code="X"))

    def test_inactive_org_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        apps.get_model("organizations", "Organization").objects.filter(id=org_id).update(status="suspended")
        with pytest.raises(InventoryError, match="inactive organization"):
            create_item_category(CreateItemCategoryInput(context=ctx, name="Frozen", code="FRZ"))

    def test_empty_name_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(InventoryError, match="Category name cannot be empty"):
            create_item_category(CreateItemCategoryInput(context=ctx, name="   ", code="BLANK"))

    def test_empty_code_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(InventoryError, match="Category code cannot be empty"):
            create_item_category(CreateItemCategoryInput(context=ctx, name="No Code", code="   "))

    def test_parent_not_found(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(CategoryNotFoundError, match="Parent category not found"):
            create_item_category(
                CreateItemCategoryInput(context=ctx, name="Orphan", code="ORPH", parent_id=uuid.uuid4())
            )

    def test_parent_org_mismatch(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        foreign_parent = create_item_category(
            CreateItemCategoryInput(context=_second_org_context(), name="Foreign", code="FRG")
        )
        with pytest.raises(OrganizationMismatchError):
            create_item_category(
                CreateItemCategoryInput(
                    context=ctx,
                    name="Child",
                    code="CHILD",
                    parent_id=foreign_parent.category_id,
                )
            )


@pytest.mark.django_db
class TestUpdateItemBranches:
    """Covers every guard branch of the item-update command."""

    def _make_item(self, ctx: ExecutionContext) -> uuid.UUID:
        cat = create_item_category(
            CreateItemCategoryInput(context=ctx, name="Branch Cat", code=f"BCAT-{uuid.uuid4().hex[:6]}")
        )
        item = create_item(
            CreateItemInput(
                context=ctx,
                category_id=cat.category_id,
                item_code=f"IT-{uuid.uuid4().hex[:6]}",
                name="Branch Item",
            )
        )
        return item.item_id

    def test_org_context_required(self):
        with pytest.raises(InventoryError, match="Organization context is required"):
            update_item(UpdateItemInput(context=_no_org_ctx(), item_id=uuid.uuid4(), name="x"))

    def test_actor_id_required(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        item_id = self._make_item(ctx)
        with pytest.raises(InventoryError, match="Actor ID is required"):
            update_item(UpdateItemInput(context=_no_actor_ctx(org_id), item_id=item_id, name="x"))

    def test_item_not_found(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(ItemNotFoundError, match="Item not found"):
            update_item(UpdateItemInput(context=ctx, item_id=uuid.uuid4(), name="x"))

    def test_update_all_optional_fields(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        item_id = self._make_item(ctx)
        cat2 = create_item_category(
            CreateItemCategoryInput(context=ctx, name="Second Cat", code=f"SEC-{uuid.uuid4().hex[:6]}")
        )
        res = update_item(
            UpdateItemInput(
                context=ctx,
                item_id=item_id,
                name="  Renamed Item  ",
                description="  New description  ",
                category_id=cat2.category_id,
                unit_of_measure="  boxes  ",
                item_type=ItemType.RELIEF_GOOD.value,
                track_batches=True,
                track_expiry=True,
                reorder_threshold=Decimal("12.00"),
                default_unit_cost=Decimal("3.50"),
                is_active=False,
            )
        )
        item = Item.objects.get(id=item_id)
        assert item.name == "Renamed Item"
        assert item.description == "New description"
        assert item.category_id == cat2.category_id
        assert item.unit_of_measure == "boxes"
        assert item.item_type == ItemType.RELIEF_GOOD.value
        assert item.track_batches is True
        assert item.track_expiry is True
        assert item.reorder_threshold == Decimal("12.00")
        assert item.default_unit_cost == Decimal("3.50")
        assert item.is_active is False
        assert res.is_active is False

    def test_update_without_name_keeps_existing(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        item_id = self._make_item(ctx)
        update_item(UpdateItemInput(context=ctx, item_id=item_id, description="only description"))
        item = Item.objects.get(id=item_id)
        assert item.name == "Branch Item"
        assert item.description == "only description"

    def test_blank_unit_of_measure_defaults_to_each(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        item_id = self._make_item(ctx)
        update_item(UpdateItemInput(context=ctx, item_id=item_id, unit_of_measure="   "))
        assert Item.objects.get(id=item_id).unit_of_measure == "each"

    def test_empty_name_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        item_id = self._make_item(ctx)
        with pytest.raises(InventoryError, match="Item name cannot be empty"):
            update_item(UpdateItemInput(context=ctx, item_id=item_id, name="   "))

    def test_category_not_found(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        item_id = self._make_item(ctx)
        with pytest.raises(CategoryNotFoundError, match="Category not found"):
            update_item(UpdateItemInput(context=ctx, item_id=item_id, category_id=uuid.uuid4()))

    def test_category_org_mismatch(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        item_id = self._make_item(ctx)
        foreign_cat = create_item_category(
            CreateItemCategoryInput(context=_second_org_context(), name="Foreign Cat", code="FRGCAT")
        )
        with pytest.raises(OrganizationMismatchError):
            update_item(UpdateItemInput(context=ctx, item_id=item_id, category_id=foreign_cat.category_id))

    def test_invalid_item_type_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        item_id = self._make_item(ctx)
        with pytest.raises(InventoryError, match="Invalid item type"):
            update_item(UpdateItemInput(context=ctx, item_id=item_id, item_type="unknown_type"))

    def test_negative_reorder_threshold_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        item_id = self._make_item(ctx)
        with pytest.raises(InventoryError, match="Reorder threshold cannot be negative"):
            update_item(UpdateItemInput(context=ctx, item_id=item_id, reorder_threshold=Decimal("-1.00")))

    def test_negative_default_unit_cost_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        item_id = self._make_item(ctx)
        with pytest.raises(InventoryError, match="Default unit cost cannot be negative"):
            update_item(UpdateItemInput(context=ctx, item_id=item_id, default_unit_cost=Decimal("-0.01")))


@pytest.mark.django_db
class TestCreateWarehouseBranches:
    """Covers every guard branch of the warehouse creation command."""

    def test_org_context_required(self):
        with pytest.raises(InventoryError, match="Organization context is required"):
            create_warehouse(CreateWarehouseInput(context=_no_org_ctx(), name="W", code="W"))

    def test_actor_id_required(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, _ = org_context
        with pytest.raises(InventoryError, match="Actor ID is required"):
            create_warehouse(CreateWarehouseInput(context=_no_actor_ctx(org_id), name="W", code="W"))

    def test_inactive_org_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        apps.get_model("organizations", "Organization").objects.filter(id=org_id).update(status="suspended")
        with pytest.raises(InventoryError, match="inactive organization"):
            create_warehouse(CreateWarehouseInput(context=ctx, name="Frozen Depot", code="WH-FRZ"))

    def test_empty_name_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(InventoryError, match="Warehouse name cannot be empty"):
            create_warehouse(CreateWarehouseInput(context=ctx, name="   ", code="WH-BLANK"))

    def test_empty_code_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(InventoryError, match="Warehouse code cannot be empty"):
            create_warehouse(CreateWarehouseInput(context=ctx, name="No Code Depot", code="   "))

    def test_invalid_warehouse_type_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(InventoryError, match="Invalid warehouse type"):
            create_warehouse(
                CreateWarehouseInput(context=ctx, name="Bogus", code="WH-BOGUS", warehouse_type="moon_base")
            )

    def test_duplicate_code_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        create_warehouse(CreateWarehouseInput(context=ctx, name="First Depot", code="WH-DUP"))
        with pytest.raises(InventoryError, match="already exists"):
            create_warehouse(CreateWarehouseInput(context=ctx, name="Second Depot", code="WH-DUP"))


@pytest.mark.django_db
class TestUpdateWarehouseBranches:
    """Covers every guard branch of the warehouse-update command."""

    def _make_warehouse(self, ctx: ExecutionContext) -> uuid.UUID:
        res = create_warehouse(
            CreateWarehouseInput(context=ctx, name="Branch Depot", code=f"BWH-{uuid.uuid4().hex[:6]}")
        )
        return res.warehouse_id

    def test_org_context_required(self):
        with pytest.raises(InventoryError, match="Organization context is required"):
            update_warehouse(UpdateWarehouseInput(context=_no_org_ctx(), warehouse_id=uuid.uuid4(), name="x"))

    def test_actor_id_required(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        warehouse_id = self._make_warehouse(ctx)
        with pytest.raises(InventoryError, match="Actor ID is required"):
            update_warehouse(UpdateWarehouseInput(context=_no_actor_ctx(org_id), warehouse_id=warehouse_id, name="x"))

    def test_warehouse_not_found(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(WarehouseNotFoundError, match="Warehouse not found"):
            update_warehouse(UpdateWarehouseInput(context=ctx, warehouse_id=uuid.uuid4(), name="x"))

    def test_update_all_optional_fields(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        warehouse_id = self._make_warehouse(ctx)
        branch = create_branch(CreateBranchInput(context=ctx, name="Branch One", code="BR-ONE"))
        custodian_id = uuid.uuid4()
        res = update_warehouse(
            UpdateWarehouseInput(
                context=ctx,
                warehouse_id=warehouse_id,
                name="  Renamed Depot  ",
                warehouse_type=WarehouseType.FIELD_DISPENSARY.value,
                branch_id=branch.branch_id,
                custodian_id=custodian_id,
                address="  New Address  ",
                is_active=False,
            )
        )
        wh = Warehouse.objects.get(id=warehouse_id)
        assert wh.name == "Renamed Depot"
        assert wh.warehouse_type == WarehouseType.FIELD_DISPENSARY.value
        assert wh.branch_id == branch.branch_id
        assert wh.custodian_id == custodian_id
        assert wh.address == "New Address"
        assert wh.is_active is False
        assert res.is_active is False

    def test_update_without_name_keeps_existing(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        warehouse_id = self._make_warehouse(ctx)
        update_warehouse(UpdateWarehouseInput(context=ctx, warehouse_id=warehouse_id, address="Only address"))
        wh = Warehouse.objects.get(id=warehouse_id)
        assert wh.name == "Branch Depot"
        assert wh.address == "Only address"

    def test_empty_name_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        warehouse_id = self._make_warehouse(ctx)
        with pytest.raises(InventoryError, match="Warehouse name cannot be empty"):
            update_warehouse(UpdateWarehouseInput(context=ctx, warehouse_id=warehouse_id, name="   "))

    def test_invalid_warehouse_type_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        warehouse_id = self._make_warehouse(ctx)
        with pytest.raises(InventoryError, match="Invalid warehouse type"):
            update_warehouse(UpdateWarehouseInput(context=ctx, warehouse_id=warehouse_id, warehouse_type="moon_base"))

    def test_foreign_branch_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        warehouse_id = self._make_warehouse(ctx)
        foreign_branch = create_branch(
            CreateBranchInput(context=_second_org_context(), name="Foreign Branch", code="FB-ONE")
        )
        with pytest.raises(InventoryError, match="Referenced branch does not belong"):
            update_warehouse(
                UpdateWarehouseInput(context=ctx, warehouse_id=warehouse_id, branch_id=foreign_branch.branch_id)
            )


@pytest.mark.django_db
class TestCreateStorageLocationBranches:
    """Covers every guard branch of the storage-location creation command."""

    def _make_warehouse(self, ctx: ExecutionContext) -> uuid.UUID:
        res = create_warehouse(CreateWarehouseInput(context=ctx, name="Loc Depot", code=f"LWH-{uuid.uuid4().hex[:6]}"))
        return res.warehouse_id

    def test_org_context_required(self):
        with pytest.raises(InventoryError, match="Organization context is required"):
            create_storage_location(
                CreateStorageLocationInput(context=_no_org_ctx(), warehouse_id=uuid.uuid4(), name="L", code="L")
            )

    def test_actor_id_required(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        warehouse_id = self._make_warehouse(ctx)
        with pytest.raises(InventoryError, match="Actor ID is required"):
            create_storage_location(
                CreateStorageLocationInput(context=_no_actor_ctx(org_id), warehouse_id=warehouse_id, name="L", code="L")
            )

    def test_warehouse_not_found(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(WarehouseNotFoundError, match="Warehouse not found"):
            create_storage_location(
                CreateStorageLocationInput(context=ctx, warehouse_id=uuid.uuid4(), name="L", code="L")
            )

    def test_empty_name_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        warehouse_id = self._make_warehouse(ctx)
        with pytest.raises(InventoryError, match="Storage location name cannot be empty"):
            create_storage_location(
                CreateStorageLocationInput(context=ctx, warehouse_id=warehouse_id, name="   ", code="L")
            )

    def test_empty_code_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        warehouse_id = self._make_warehouse(ctx)
        with pytest.raises(InventoryError, match="Storage location code cannot be empty"):
            create_storage_location(
                CreateStorageLocationInput(context=ctx, warehouse_id=warehouse_id, name="No Code", code="   ")
            )


@pytest.mark.django_db
class TestCreateItemBranches:
    """Covers every guard branch of the item creation command."""

    def _make_category(self, ctx: ExecutionContext) -> uuid.UUID:
        return create_item_category(
            CreateItemCategoryInput(context=ctx, name="Item Branch Cat", code=f"IBC-{uuid.uuid4().hex[:6]}")
        ).category_id

    def test_org_context_required(self):
        with pytest.raises(InventoryError, match="Organization context is required"):
            create_item(CreateItemInput(context=_no_org_ctx(), category_id=uuid.uuid4(), item_code="IT-1", name="Item"))

    def test_actor_id_required(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        cat_id = self._make_category(ctx)
        with pytest.raises(InventoryError, match="Actor ID is required"):
            create_item(
                CreateItemInput(context=_no_actor_ctx(org_id), category_id=cat_id, item_code="IT-1", name="Item")
            )

    def test_inactive_org_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        cat_id = self._make_category(ctx)
        apps.get_model("organizations", "Organization").objects.filter(id=org_id).update(status="suspended")
        with pytest.raises(InventoryError, match="inactive organization"):
            create_item(CreateItemInput(context=ctx, category_id=cat_id, item_code="IT-1", name="Item"))

    def test_empty_name_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        cat_id = self._make_category(ctx)
        with pytest.raises(InventoryError, match="Item name cannot be empty"):
            create_item(CreateItemInput(context=ctx, category_id=cat_id, item_code="IT-1", name="   "))

    def test_empty_code_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        cat_id = self._make_category(ctx)
        with pytest.raises(InventoryError, match="Item code cannot be empty"):
            create_item(CreateItemInput(context=ctx, category_id=cat_id, item_code="   ", name="Item"))

    def test_invalid_item_type_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        cat_id = self._make_category(ctx)
        with pytest.raises(InventoryError, match="Invalid item type"):
            create_item(
                CreateItemInput(
                    context=ctx,
                    category_id=cat_id,
                    item_code="IT-BAD",
                    name="Bad Type Item",
                    item_type="spaceship",
                )
            )

    def test_category_not_found(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(CategoryNotFoundError, match="Item category not found"):
            create_item(
                CreateItemInput(context=ctx, category_id=uuid.uuid4(), item_code="IT-NOCAT", name="No Cat Item")
            )


@pytest.mark.django_db
class TestCreateItemBatchBranches:
    """Covers every guard branch of the item-batch creation command."""

    def _make_item(self, ctx: ExecutionContext) -> uuid.UUID:
        cat = create_item_category(
            CreateItemCategoryInput(context=ctx, name="Batch Cat", code=f"BTC-{uuid.uuid4().hex[:6]}")
        )
        return create_item(
            CreateItemInput(
                context=ctx,
                category_id=cat.category_id,
                item_code=f"BTI-{uuid.uuid4().hex[:6]}",
                name="Batch Item",
                track_batches=True,
            )
        ).item_id

    def test_org_context_required(self):
        with pytest.raises(InventoryError, match="Organization context is required"):
            create_item_batch(CreateItemBatchInput(context=_no_org_ctx(), item_id=uuid.uuid4(), batch_number="LOT-1"))

    def test_actor_id_required(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        item_id = self._make_item(ctx)
        with pytest.raises(InventoryError, match="Actor ID is required"):
            create_item_batch(
                CreateItemBatchInput(context=_no_actor_ctx(org_id), item_id=item_id, batch_number="LOT-1")
            )

    def test_item_not_found(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(ItemNotFoundError, match="Item not found in this organization"):
            create_item_batch(CreateItemBatchInput(context=ctx, item_id=uuid.uuid4(), batch_number="LOT-1"))

    def test_empty_batch_number_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        item_id = self._make_item(ctx)
        with pytest.raises(InventoryError, match="Batch number cannot be empty"):
            create_item_batch(CreateItemBatchInput(context=ctx, item_id=item_id, batch_number="   "))
