import uuid
from datetime import date
from decimal import Decimal
from types import SimpleNamespace

import pytest
from django.apps import apps
from django.core.exceptions import PermissionDenied

from abren_one.modules.organizations.public import (
    CreateDepartmentInput,
    CreateOrganizationInput,
    create_department,
    create_organization,
)
from abren_one.modules.procurement.application.commands.approve_purchase_requisition import (
    ApprovePurchaseRequisitionInput,
)
from abren_one.modules.procurement.application.commands.approve_purchase_requisition import (
    execute as approve_purchase_requisition,
)
from abren_one.modules.procurement.application.commands.cancel_purchase_order import (
    CancelPurchaseOrderInput,
)
from abren_one.modules.procurement.application.commands.cancel_purchase_order import (
    execute as cancel_purchase_order,
)
from abren_one.modules.procurement.application.commands.close_purchase_order import (
    ClosePurchaseOrderInput,
)
from abren_one.modules.procurement.application.commands.close_purchase_order import (
    execute as close_purchase_order,
)
from abren_one.modules.procurement.application.commands.create_purchase_order import (
    CreateAllocationInput,
    CreatePurchaseOrderInput,
    CreatePurchaseOrderItemInput,
)
from abren_one.modules.procurement.application.commands.create_purchase_order import (
    execute as create_purchase_order,
)
from abren_one.modules.procurement.application.commands.create_purchase_requisition import (
    CreatePurchaseRequisitionInput,
    CreateRequisitionItemInput,
)
from abren_one.modules.procurement.application.commands.create_purchase_requisition import (
    execute as create_purchase_requisition,
)
from abren_one.modules.procurement.application.commands.create_vendor import (
    CreateVendorInput,
)
from abren_one.modules.procurement.application.commands.create_vendor import (
    execute as create_vendor,
)
from abren_one.modules.procurement.application.commands.deactivate_vendor import (
    DeactivateVendorInput,
)
from abren_one.modules.procurement.application.commands.deactivate_vendor import (
    execute as deactivate_vendor,
)
from abren_one.modules.procurement.application.commands.inspect_goods_receipt import (
    InspectGoodsReceiptInput,
    InspectReceiptItemInput,
)
from abren_one.modules.procurement.application.commands.inspect_goods_receipt import (
    execute as inspect_goods_receipt,
)
from abren_one.modules.procurement.application.commands.issue_purchase_order import (
    IssuePurchaseOrderInput,
)
from abren_one.modules.procurement.application.commands.issue_purchase_order import (
    execute as issue_purchase_order,
)
from abren_one.modules.procurement.application.commands.record_goods_receipt import (
    RecordGoodsReceiptInput,
    RecordReceiptItemInput,
)
from abren_one.modules.procurement.application.commands.record_goods_receipt import (
    execute as record_goods_receipt,
)
from abren_one.modules.procurement.application.commands.reject_purchase_requisition import (
    RejectPurchaseRequisitionInput,
)
from abren_one.modules.procurement.application.commands.reject_purchase_requisition import (
    execute as reject_purchase_requisition,
)
from abren_one.modules.procurement.application.commands.return_requisition_to_draft import (
    ReturnRequisitionToDraftInput,
)
from abren_one.modules.procurement.application.commands.return_requisition_to_draft import (
    execute as return_requisition_to_draft,
)
from abren_one.modules.procurement.application.commands.submit_purchase_requisition import (
    SubmitPurchaseRequisitionInput,
)
from abren_one.modules.procurement.application.commands.submit_purchase_requisition import (
    execute as submit_purchase_requisition,
)
from abren_one.modules.procurement.application.commands.update_draft_purchase_order import (
    UpdateDraftPurchaseOrderInput,
)
from abren_one.modules.procurement.application.commands.update_draft_purchase_order import (
    execute as update_draft_purchase_order,
)
from abren_one.modules.procurement.application.commands.update_draft_requisition import (
    UpdateDraftRequisitionInput,
)
from abren_one.modules.procurement.application.commands.update_draft_requisition import (
    execute as update_draft_requisition,
)
from abren_one.modules.procurement.application.commands.update_vendor import (
    UpdateVendorInput,
)
from abren_one.modules.procurement.application.commands.update_vendor import (
    execute as update_vendor,
)
from abren_one.modules.procurement.domain.exceptions import (
    CancellationBlockedError,
    EmptyRequisitionError,
    GoodsReceiptNotFoundError,
    InactiveVendorError,
    InspectionQuantityError,
    InvalidPurchaseOrderTransitionError,
    InvalidRequisitionTransitionError,
    OrganizationMismatchError,
    OverAllocationError,
    ProcurementError,
    PurchaseOrderNotFoundError,
    RequisitionNotFoundError,
    SelfApprovalError,
    VendorNotFoundError,
)
from abren_one.modules.procurement.domain.value_objects import (
    AuthorizationStatus,
    PurchaseOrderStatus,
    ReceiptType,
    VendorType,
)
from abren_one.modules.procurement.models import (
    GoodsReceiptNote,
    OrderLineAllocation,
    PurchaseOrder,
    PurchaseRequisition,
    RequisitionItem,
    Vendor,
)
from abren_one.modules.programs.public import (
    CreateProgramInput,
    CreateProjectActivityInput,
    CreateProjectInput,
    create_program,
    create_project,
    create_project_activity,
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
            name=f"Relief NGO {uuid.uuid4().hex[:6]}",
            slug=f"relief-ngo-{uuid.uuid4().hex[:6]}",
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


@pytest.mark.django_db
class TestVendorCommands:
    def test_create_vendor_success(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        res = create_vendor(
            CreateVendorInput(
                context=ctx,
                name="Acme Medical Supplies",
                vendor_type=VendorType.GOODS.value,
                tax_id="TAX-12345",
                country="ETH",
                contact_name="Abebe Bikila",
                email="contact@acme.et",
                default_payment_terms="Net 30",
            )
        )
        assert res.name == "Acme Medical Supplies"
        assert res.is_active is True
        vendor = Vendor.objects.get(id=res.vendor_id)
        assert vendor.organization_id == org_id
        assert vendor.tax_id == "TAX-12345"

        audit = AuditEvent.objects.filter(
            organization_id=org_id,
            action="procurement.vendor.created",
            target_id=res.vendor_id,
        ).first()
        assert audit is not None

    def test_duplicate_vendor_name_fails(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        create_vendor(CreateVendorInput(context=ctx, name="Duplicate Vendor"))
        with pytest.raises(ProcurementError, match="already exists"):
            create_vendor(CreateVendorInput(context=ctx, name="Duplicate Vendor"))

    def test_duplicate_tax_id_fails(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        create_vendor(CreateVendorInput(context=ctx, name="Vendor 1", tax_id="SAME-TAX"))
        with pytest.raises(ProcurementError, match="tax ID 'SAME-TAX' already exists"):
            create_vendor(CreateVendorInput(context=ctx, name="Vendor 2", tax_id="SAME-TAX"))

    def test_update_vendor(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v_res = create_vendor(CreateVendorInput(context=ctx, name="Old Name"))
        up_res = update_vendor(
            UpdateVendorInput(
                context=ctx,
                vendor_id=v_res.vendor_id,
                name="New Name",
                default_payment_terms="Net 60",
            )
        )
        assert up_res.name == "New Name"
        vendor = Vendor.objects.get(id=v_res.vendor_id)
        assert vendor.name == "New Name"
        assert vendor.default_payment_terms == "Net 60"

    def test_deactivate_vendor(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v_res = create_vendor(CreateVendorInput(context=ctx, name="To Deactivate"))
        deact_res = deactivate_vendor(
            DeactivateVendorInput(
                context=ctx,
                vendor_id=v_res.vendor_id,
                reason="Vendor ceased operations",
            )
        )
        assert deact_res.is_active is False
        assert deact_res.deactivation_reason == "Vendor ceased operations"

        # Updating deactivated vendor fails
        with pytest.raises(InactiveVendorError):
            update_vendor(
                UpdateVendorInput(
                    context=ctx,
                    vendor_id=v_res.vendor_id,
                    name="Attempt Update",
                )
            )


@pytest.mark.django_db
class TestPurchaseRequisitionLifecycle:
    def test_create_and_update_draft_requisition(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        req_res = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx,
                title="Q1 School Materials",
                items=[
                    CreateRequisitionItemInput(
                        description="Exercise Books",
                        quantity=Decimal("500"),
                        unit="books",
                        estimated_unit_price=Decimal("2.50"),
                    ),
                    CreateRequisitionItemInput(
                        description="Blue Pens",
                        quantity=Decimal("300"),
                        unit="boxes",
                        estimated_unit_price=Decimal("1.20"),
                    ),
                ],
            )
        )
        assert req_res.authorization_status == AuthorizationStatus.DRAFT.value
        assert req_res.requisition_number.startswith("PR-")
        assert req_res.total_estimated_cost == Decimal("1610.00")  # 500*2.50 + 300*1.20 = 1250 + 360

        # Update draft requisition
        up_res = update_draft_requisition(
            UpdateDraftRequisitionInput(
                context=ctx,
                requisition_id=req_res.requisition_id,
                title="Q1 Revised School Materials",
                items=[
                    CreateRequisitionItemInput(
                        description="Exercise Books",
                        quantity=Decimal("600"),
                        unit="books",
                        estimated_unit_price=Decimal("2.50"),
                    ),
                ],
            )
        )
        assert up_res.title == "Q1 Revised School Materials"
        assert up_res.total_estimated_cost == Decimal("1500.00")

    def test_submit_empty_requisition_fails(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_res = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx,
                title="Empty Requisition",
                items=[],
            )
        )
        with pytest.raises(EmptyRequisitionError):
            submit_purchase_requisition(
                SubmitPurchaseRequisitionInput(
                    context=ctx,
                    requisition_id=req_res.requisition_id,
                )
            )

    def test_approval_and_segregation_of_duties(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_res = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx,
                title="Dormitory Food Supplies",
                items=[
                    CreateRequisitionItemInput(
                        description="Rice 50kg Bags",
                        quantity=Decimal("50"),
                        unit="bags",
                        estimated_unit_price=Decimal("40.00"),
                    )
                ],
            )
        )
        submit_purchase_requisition(
            SubmitPurchaseRequisitionInput(
                context=ctx,
                requisition_id=req_res.requisition_id,
            )
        )

        # Self-approval fails!
        with pytest.raises(SelfApprovalError):
            approve_purchase_requisition(
                ApprovePurchaseRequisitionInput(
                    context=ctx,
                    requisition_id=req_res.requisition_id,
                )
            )

        # Different approver succeeds
        approver_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=ctx.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="owner",
        )
        app_res = approve_purchase_requisition(
            ApprovePurchaseRequisitionInput(
                context=approver_ctx,
                requisition_id=req_res.requisition_id,
            )
        )
        assert app_res.authorization_status == AuthorizationStatus.APPROVED.value
        assert app_res.approved_by == approver_ctx.actor_id

        # Cannot edit approved requisition
        with pytest.raises(InvalidRequisitionTransitionError):
            update_draft_requisition(
                UpdateDraftRequisitionInput(
                    context=ctx,
                    requisition_id=req_res.requisition_id,
                    title="Attempt Edit",
                )
            )

    def test_rejection_and_return_to_draft(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_res = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx,
                title="Office Luxury Chairs",
                items=[
                    CreateRequisitionItemInput(
                        description="Chairs",
                        quantity=Decimal("10"),
                        unit="pcs",
                        estimated_unit_price=Decimal("500.00"),
                    )
                ],
            )
        )
        submit_purchase_requisition(
            SubmitPurchaseRequisitionInput(
                context=ctx,
                requisition_id=req_res.requisition_id,
            )
        )

        approver_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=ctx.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        rej_res = reject_purchase_requisition(
            RejectPurchaseRequisitionInput(
                context=approver_ctx,
                requisition_id=req_res.requisition_id,
                rejection_reason="Exceeds budget cap for office furniture.",
            )
        )
        assert rej_res.authorization_status == AuthorizationStatus.REJECTED.value

        # Requester returns rejected requisition to draft for revision
        rev_res = return_requisition_to_draft(
            ReturnRequisitionToDraftInput(
                context=ctx,
                requisition_id=req_res.requisition_id,
            )
        )
        assert rev_res.authorization_status == AuthorizationStatus.DRAFT.value
        req = PurchaseRequisition.objects.get(id=req_res.requisition_id)
        assert req.rejection_reason == ""


@pytest.mark.django_db
class TestPurchaseOrderLifecycle:
    def test_po_creation_with_line_allocation(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        vendor_res = create_vendor(
            CreateVendorInput(
                context=ctx,
                name="Stationery Mega Store",
                default_payment_terms="Net 30",
            )
        )
        req_res = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx,
                title="Books & Pens",
                items=[
                    CreateRequisitionItemInput(
                        description="Exercise Books",
                        quantity=Decimal("100"),
                        unit="books",
                        estimated_unit_price=Decimal("2.00"),
                    )
                ],
            )
        )
        submit_purchase_requisition(SubmitPurchaseRequisitionInput(context=ctx, requisition_id=req_res.requisition_id))
        approver_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=ctx.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="owner",
        )
        approve_purchase_requisition(
            ApprovePurchaseRequisitionInput(
                context=approver_ctx,
                requisition_id=req_res.requisition_id,
            )
        )

        req = PurchaseRequisition.objects.get(id=req_res.requisition_id)
        req_item = req.items.first()
        assert req_item is not None

        # Create PO fulfilling 60 of the 100 requested
        po_res = create_purchase_order(
            CreatePurchaseOrderInput(
                context=ctx,
                vendor_id=vendor_res.vendor_id,
                requisition_id=req_res.requisition_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description="Exercise Books",
                        quantity=Decimal("60"),
                        unit="books",
                        unit_price=Decimal("1.90"),
                        allocations=[
                            CreateAllocationInput(
                                requisition_item_id=req_item.id,
                                allocated_quantity=Decimal("60"),
                            )
                        ],
                    )
                ],
            )
        )
        assert po_res.order_number.startswith("PO-")
        assert po_res.status == PurchaseOrderStatus.DRAFT.value
        assert po_res.total_amount == Decimal("114.00")  # 60 * 1.90

        # Try to over-allocate the remaining 40 with a 50 allocation
        with pytest.raises(OverAllocationError):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx,
                    vendor_id=vendor_res.vendor_id,
                    requisition_id=req_res.requisition_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Exercise Books - Second Batch",
                            quantity=Decimal("50"),
                            unit="books",
                            unit_price=Decimal("1.90"),
                            allocations=[
                                CreateAllocationInput(
                                    requisition_item_id=req_item.id,
                                    allocated_quantity=Decimal("50"),
                                )
                            ],
                        )
                    ],
                )
            )

    def test_po_issuance_and_cancellation(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v_res = create_vendor(
            CreateVendorInput(
                context=ctx,
                name="Hardware Store",
                default_payment_terms="Net 45",
            )
        )
        po_res = create_purchase_order(
            CreatePurchaseOrderInput(
                context=ctx,
                vendor_id=v_res.vendor_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description="Hammer",
                        quantity=Decimal("5"),
                        unit="pcs",
                        unit_price=Decimal("15.00"),
                    )
                ],
            )
        )

        issue_res = issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=po_res.order_id))
        assert issue_res.status == PurchaseOrderStatus.ISSUED.value
        assert issue_res.payment_terms == "Net 45"

        cancel_res = cancel_purchase_order(
            CancelPurchaseOrderInput(
                context=ctx,
                order_id=po_res.order_id,
                cancellation_reason="Project cancelled by donor.",
            )
        )
        assert cancel_res.status == PurchaseOrderStatus.CANCELLED.value

    def test_po_preserves_custom_payment_terms_on_issue(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        """BUG-1 regression test: manually updated payment terms must not be overwritten by vendor default on issue."""
        _, ctx = org_context
        v_res = create_vendor(
            CreateVendorInput(
                context=ctx,
                name="Specialty Chemicals",
                default_payment_terms="Net 30",
            )
        )
        po_res = create_purchase_order(
            CreatePurchaseOrderInput(
                context=ctx,
                vendor_id=v_res.vendor_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description="Lab Reagents",
                        quantity=Decimal("2"),
                        unit="bottles",
                        unit_price=Decimal("120.00"),
                    )
                ],
            )
        )
        # Update draft PO with negotiated custom terms
        po = PurchaseOrder.objects.get(id=po_res.order_id)
        po.payment_terms = "Net 90 Negotiated"
        po.save()

        # Issue the order
        issue_res = issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=po.id))
        assert issue_res.payment_terms == "Net 90 Negotiated"
        po.refresh_from_db()
        assert po.payment_terms == "Net 90 Negotiated"

    def test_close_purchase_order(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v_res = create_vendor(CreateVendorInput(context=ctx, name="Printer Supplier"))
        po_res = create_purchase_order(
            CreatePurchaseOrderInput(
                context=ctx,
                vendor_id=v_res.vendor_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description="Printer",
                        quantity=Decimal("1"),
                        unit="each",
                        unit_price=Decimal("350.00"),
                    )
                ],
            )
        )
        issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=po_res.order_id))
        close_res = close_purchase_order(ClosePurchaseOrderInput(context=ctx, order_id=po_res.order_id))
        assert close_res.status == PurchaseOrderStatus.CLOSED.value


@pytest.mark.django_db
class TestGoodsReceiptAndInspection:
    def test_grn_recording_and_inspection(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v_res = create_vendor(CreateVendorInput(context=ctx, name="Grain Wholesaler"))
        po_res = create_purchase_order(
            CreatePurchaseOrderInput(
                context=ctx,
                vendor_id=v_res.vendor_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description="Wheat Grain 100kg",
                        quantity=Decimal("20"),
                        unit="bags",
                        unit_price=Decimal("80.00"),
                    )
                ],
            )
        )
        issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=po_res.order_id))

        order = PurchaseOrder.objects.get(id=po_res.order_id)
        po_item = order.items.first()
        assert po_item is not None

        # Record GRN for 20 bags
        grn_res = record_goods_receipt(
            RecordGoodsReceiptInput(
                context=ctx,
                purchase_order_id=order.id,
                received_date=date.today(),
                receipt_type=ReceiptType.GOODS.value,
                items=[
                    RecordReceiptItemInput(
                        po_item_id=po_item.id,
                        quantity_received=Decimal("20"),
                    )
                ],
            )
        )
        assert grn_res.receipt_number.startswith("GRN-")
        assert grn_res.is_fully_inspected is False

        grn = GoodsReceiptNote.objects.get(id=grn_res.receipt_id)
        grn_item = grn.items.first()
        assert grn_item is not None

        # Inspection quantity mismatch fails (18 accepted + 1 rejected != 20 received)
        with pytest.raises(InspectionQuantityError):
            inspect_goods_receipt(
                InspectGoodsReceiptInput(
                    context=ctx,
                    receipt_id=grn.id,
                    inspections=[
                        InspectReceiptItemInput(
                            grn_item_id=grn_item.id,
                            quantity_accepted=Decimal("18"),
                            quantity_rejected=Decimal("1"),
                        )
                    ],
                )
            )

        # Proper inspection: 18 accepted, 2 rejected due to moisture damage
        insp_res = inspect_goods_receipt(
            InspectGoodsReceiptInput(
                context=ctx,
                receipt_id=grn.id,
                inspections=[
                    InspectReceiptItemInput(
                        grn_item_id=grn_item.id,
                        quantity_accepted=Decimal("18"),
                        quantity_rejected=Decimal("2"),
                        rejection_reason="Moisture damage during transport",
                    )
                ],
            )
        )
        assert insp_res.is_fully_inspected is True
        assert insp_res.has_rejections is True

        # Now attempting to cancel PO should be blocked because of accepted receipts!
        with pytest.raises(CancellationBlockedError):
            cancel_purchase_order(
                CancelPurchaseOrderInput(
                    context=ctx,
                    order_id=order.id,
                    cancellation_reason="Attempt cancel",
                )
            )

    def test_over_receipt_records_audit_warning(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        """CONCERN-1: Over-receipt must record warning metadata in the audit event."""
        org_id, ctx = org_context
        v_res = create_vendor(CreateVendorInput(context=ctx, name="Generous Supplier"))
        po_res = create_purchase_order(
            CreatePurchaseOrderInput(
                context=ctx,
                vendor_id=v_res.vendor_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description="Steel Bars",
                        quantity=Decimal("10"),
                        unit="pcs",
                        unit_price=Decimal("50.00"),
                    )
                ],
            )
        )
        issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=po_res.order_id))
        order = PurchaseOrder.objects.get(id=po_res.order_id)
        po_item = order.items.first()
        assert po_item is not None

        # Receive 12 instead of 10 (over-receipt)
        grn_res = record_goods_receipt(
            RecordGoodsReceiptInput(
                context=ctx,
                purchase_order_id=order.id,
                received_date=date.today(),
                items=[
                    RecordReceiptItemInput(
                        po_item_id=po_item.id,
                        quantity_received=Decimal("12"),
                    )
                ],
            )
        )
        assert grn_res.receipt_number.startswith("GRN-")

        # Verify audit event contains over-receipt warning
        audit = AuditEvent.objects.filter(
            organization_id=org_id,
            action="procurement.receipt.recorded",
            target_id=grn_res.receipt_id,
        ).first()
        assert audit is not None
        assert audit.metadata is not None
        assert "over_receipt_warnings" in audit.metadata
        assert audit.metadata["over_receipt_warnings"] is not None
        assert any("received 12" in w and "ordered 10" in w for w in audit.metadata["over_receipt_warnings"])

    def test_cannot_record_grn_against_draft_po(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v_res = create_vendor(CreateVendorInput(context=ctx, name="Draft Vendor"))
        po_res = create_purchase_order(
            CreatePurchaseOrderInput(
                context=ctx,
                vendor_id=v_res.vendor_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description="Item 1",
                        quantity=Decimal("10"),
                        unit="pcs",
                        unit_price=Decimal("10.00"),
                    )
                ],
            )
        )
        order = PurchaseOrder.objects.get(id=po_res.order_id)
        po_item = order.items.first()
        assert po_item is not None

        with pytest.raises(ProcurementError, match="Order must be issued"):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=ctx,
                    purchase_order_id=order.id,
                    received_date=date.today(),
                    items=[
                        RecordReceiptItemInput(
                            po_item_id=po_item.id,
                            quantity_received=Decimal("10"),
                        )
                    ],
                )
            )


@pytest.mark.django_db
class TestCrossTenantIntegrity:
    """Rigorous tenant isolation checks (P0-5)."""

    def test_vendor_from_org_a_cannot_be_used_in_org_b(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        org_a_id, ctx_a = org_context
        v_res = create_vendor(CreateVendorInput(context=ctx_a, name="Org A Vendor"))

        # Create Org B
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org_b_res = create_organization(
            CreateOrganizationInput(
                context=init_ctx,
                name="Org B",
                slug=f"org-b-{uuid.uuid4().hex[:6]}",
            )
        )
        ctx_b = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org_b_res.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        with pytest.raises(OrganizationMismatchError):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx_b,
                    vendor_id=v_res.vendor_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Test Item",
                            quantity=Decimal("1"),
                            unit_price=Decimal("10.00"),
                        )
                    ],
                )
            )

    def test_requisition_from_org_a_cannot_be_linked_in_org_b(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        org_a_id, ctx_a = org_context
        req_res = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx_a,
                title="Org A Requisition",
                items=[
                    CreateRequisitionItemInput(
                        description="Test",
                        quantity=Decimal("5"),
                        estimated_unit_price=Decimal("10.00"),
                    )
                ],
            )
        )

        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org_b_res = create_organization(
            CreateOrganizationInput(
                context=init_ctx,
                name="Org B 2",
                slug=f"org-b-2-{uuid.uuid4().hex[:6]}",
            )
        )
        ctx_b = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org_b_res.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        v_b = create_vendor(CreateVendorInput(context=ctx_b, name="Org B Vendor"))

        with pytest.raises(OrganizationMismatchError):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx_b,
                    vendor_id=v_b.vendor_id,
                    requisition_id=req_res.requisition_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Test",
                            quantity=Decimal("5"),
                            unit_price=Decimal("10.00"),
                        )
                    ],
                )
            )


def _second_org_context() -> ExecutionContext:
    """Create an isolated organization and return a USER context scoped to it."""
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=uuid.uuid4(),
    )
    org_res = create_organization(
        CreateOrganizationInput(
            context=init_ctx,
            name=f"Other NGO {uuid.uuid4().hex[:6]}",
            slug=f"other-ngo-{uuid.uuid4().hex[:6]}",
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
class TestUpdateDraftPurchaseOrder:
    """Covers the draft-PO mutation command and every failure branch."""

    def _draft_order(self, ctx: ExecutionContext) -> tuple[uuid.UUID, uuid.UUID]:
        """Create a vendor and a single-line draft PO; return (order_id, vendor_id)."""
        vendor_res = create_vendor(
            CreateVendorInput(context=ctx, name="Widget Supplies", default_payment_terms="Net 30")
        )
        po_res = create_purchase_order(
            CreatePurchaseOrderInput(
                context=ctx,
                vendor_id=vendor_res.vendor_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description="Widget",
                        quantity=Decimal("10"),
                        unit="pcs",
                        unit_price=Decimal("5.00"),
                    )
                ],
            )
        )
        return po_res.order_id, vendor_res.vendor_id

    def _approved_requisition_item(self, ctx: ExecutionContext) -> RequisitionItem:
        """Drive a 100-unit requisition to APPROVED and return its single line item."""
        req_res = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx,
                title="Books Requisition",
                items=[
                    CreateRequisitionItemInput(
                        description="Exercise Books",
                        quantity=Decimal("100"),
                        unit="books",
                        estimated_unit_price=Decimal("2.00"),
                    )
                ],
            )
        )
        submit_purchase_requisition(SubmitPurchaseRequisitionInput(context=ctx, requisition_id=req_res.requisition_id))
        approver_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=ctx.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="owner",
        )
        approve_purchase_requisition(
            ApprovePurchaseRequisitionInput(context=approver_ctx, requisition_id=req_res.requisition_id)
        )
        item = RequisitionItem.objects.filter(requisition_id=req_res.requisition_id).first()
        assert item is not None
        return item

    def test_updates_scalar_fields(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        res = update_draft_purchase_order(
            UpdateDraftPurchaseOrderInput(
                context=ctx,
                order_id=order_id,
                currency="  usd  ",
                expected_delivery_date=date(2026, 3, 1),
                delivery_address="  Addis Ababa Depot  ",
                terms_and_conditions="  FOB, Net 30  ",
                notes="  Urgent  ",
            )
        )
        order = PurchaseOrder.objects.get(id=order_id)
        assert order.currency == "USD"
        assert order.expected_delivery_date == date(2026, 3, 1)
        assert order.delivery_address == "Addis Ababa Depot"
        assert order.terms_and_conditions == "FOB, Net 30"
        assert order.notes == "Urgent"
        assert res.total_amount == Decimal("50.00")

    def test_blank_currency_keeps_existing(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        update_draft_purchase_order(UpdateDraftPurchaseOrderInput(context=ctx, order_id=order_id, currency="   "))
        assert PurchaseOrder.objects.get(id=order_id).currency == "ETB"

    def test_reassign_vendor_sets_payment_terms(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        vendor_res = create_vendor(
            CreateVendorInput(context=ctx, name="Alternate Vendor", default_payment_terms="Net 90")
        )
        update_draft_purchase_order(
            UpdateDraftPurchaseOrderInput(context=ctx, order_id=order_id, vendor_id=vendor_res.vendor_id)
        )
        order = PurchaseOrder.objects.get(id=order_id)
        assert order.vendor_id == vendor_res.vendor_id
        assert order.payment_terms == "Net 90"

    def test_reassign_inactive_vendor_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        vendor_res = create_vendor(CreateVendorInput(context=ctx, name="Dormant Vendor"))
        deactivate_vendor(DeactivateVendorInput(context=ctx, vendor_id=vendor_res.vendor_id, reason="ceased"))
        with pytest.raises(InactiveVendorError):
            update_draft_purchase_order(
                UpdateDraftPurchaseOrderInput(context=ctx, order_id=order_id, vendor_id=vendor_res.vendor_id)
            )

    def test_reassign_unknown_vendor_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        with pytest.raises(VendorNotFoundError):
            update_draft_purchase_order(
                UpdateDraftPurchaseOrderInput(context=ctx, order_id=order_id, vendor_id=uuid.uuid4())
            )

    def test_reassign_vendor_from_other_org_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        other_ctx = _second_org_context()
        foreign_vendor = create_vendor(CreateVendorInput(context=other_ctx, name="Foreign Vendor"))
        with pytest.raises(OrganizationMismatchError):
            update_draft_purchase_order(
                UpdateDraftPurchaseOrderInput(context=ctx, order_id=order_id, vendor_id=foreign_vendor.vendor_id)
            )

    def test_unknown_order_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(PurchaseOrderNotFoundError):
            update_draft_purchase_order(UpdateDraftPurchaseOrderInput(context=ctx, order_id=uuid.uuid4(), notes="x"))

    def test_non_draft_order_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=order_id))
        with pytest.raises(InvalidPurchaseOrderTransitionError):
            update_draft_purchase_order(UpdateDraftPurchaseOrderInput(context=ctx, order_id=order_id, notes="x"))

    def test_missing_org_context_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        no_org_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        with pytest.raises(ProcurementError, match="Organization context is required"):
            update_draft_purchase_order(UpdateDraftPurchaseOrderInput(context=no_org_ctx, order_id=order_id, notes="x"))

    def test_items_replaced_and_blank_unit_defaulted(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        res = update_draft_purchase_order(
            UpdateDraftPurchaseOrderInput(
                context=ctx,
                order_id=order_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description="  New Line A  ",
                        quantity=Decimal("3"),
                        unit="   ",
                        unit_price=Decimal("10.00"),
                    ),
                    CreatePurchaseOrderItemInput(
                        description="New Line B",
                        quantity=Decimal("2"),
                        unit="boxes",
                        unit_price=Decimal("7.50"),
                    ),
                ],
            )
        )
        order = PurchaseOrder.objects.get(id=order_id)
        assert order.items.count() == 2
        assert not order.items.filter(description="Widget").exists()
        assert order.items.get(description="New Line A").unit == "each"
        assert res.total_amount == Decimal("45.00")

    def test_empty_item_description_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        with pytest.raises(ProcurementError, match="description cannot be empty"):
            update_draft_purchase_order(
                UpdateDraftPurchaseOrderInput(
                    context=ctx,
                    order_id=order_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="   ", quantity=Decimal("1"), unit_price=Decimal("1.00")
                        )
                    ],
                )
            )

    def test_non_positive_item_quantity_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        with pytest.raises(ProcurementError, match="quantity must be greater than zero"):
            update_draft_purchase_order(
                UpdateDraftPurchaseOrderInput(
                    context=ctx,
                    order_id=order_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Zero", quantity=Decimal("0"), unit_price=Decimal("1.00")
                        )
                    ],
                )
            )

    def test_negative_item_price_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        with pytest.raises(ProcurementError, match="unit price cannot be negative"):
            update_draft_purchase_order(
                UpdateDraftPurchaseOrderInput(
                    context=ctx,
                    order_id=order_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Negative", quantity=Decimal("1"), unit_price=Decimal("-1.00")
                        )
                    ],
                )
            )

    def test_items_with_requisition_allocation(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        req_item = self._approved_requisition_item(ctx)
        update_draft_purchase_order(
            UpdateDraftPurchaseOrderInput(
                context=ctx,
                order_id=order_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description="Exercise Books",
                        quantity=Decimal("60"),
                        unit="books",
                        unit_price=Decimal("1.90"),
                        allocations=[
                            CreateAllocationInput(
                                requisition_item_id=req_item.id,
                                allocated_quantity=Decimal("60"),
                            )
                        ],
                    )
                ],
            )
        )
        po_item = PurchaseOrder.objects.get(id=order_id).items.get()
        assert OrderLineAllocation.objects.filter(
            po_item=po_item,
            requisition_item=req_item,
            allocated_quantity=Decimal("60"),
        ).exists()

    def test_allocation_unknown_requisition_item_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        with pytest.raises(ProcurementError, match="Requisition item not found"):
            update_draft_purchase_order(
                UpdateDraftPurchaseOrderInput(
                    context=ctx,
                    order_id=order_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Books",
                            quantity=Decimal("1"),
                            unit_price=Decimal("1.00"),
                            allocations=[
                                CreateAllocationInput(
                                    requisition_item_id=uuid.uuid4(),
                                    allocated_quantity=Decimal("1"),
                                )
                            ],
                        )
                    ],
                )
            )

    def test_allocation_requisition_item_from_other_org_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        other_ctx = _second_org_context()
        foreign_req_item = self._approved_requisition_item(other_ctx)
        with pytest.raises(OrganizationMismatchError):
            update_draft_purchase_order(
                UpdateDraftPurchaseOrderInput(
                    context=ctx,
                    order_id=order_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Books",
                            quantity=Decimal("1"),
                            unit_price=Decimal("1.00"),
                            allocations=[
                                CreateAllocationInput(
                                    requisition_item_id=foreign_req_item.id,
                                    allocated_quantity=Decimal("1"),
                                )
                            ],
                        )
                    ],
                )
            )

    def test_allocation_over_requested_quantity_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        req_item = self._approved_requisition_item(ctx)  # requested = 100
        with pytest.raises(OverAllocationError):
            update_draft_purchase_order(
                UpdateDraftPurchaseOrderInput(
                    context=ctx,
                    order_id=order_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Books",
                            quantity=Decimal("150"),
                            unit="books",
                            unit_price=Decimal("1.00"),
                            allocations=[
                                CreateAllocationInput(
                                    requisition_item_id=req_item.id,
                                    allocated_quantity=Decimal("150"),
                                )
                            ],
                        )
                    ],
                )
            )

    def test_updates_emit_audit_event(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        order_id, _ = self._draft_order(ctx)
        update_draft_purchase_order(UpdateDraftPurchaseOrderInput(context=ctx, order_id=order_id, notes="Updated"))
        assert AuditEvent.objects.filter(
            organization_id=org_id,
            action="procurement.order.updated",
            target_id=order_id,
        ).exists()


def _set_org_status(org_id: uuid.UUID, status: str) -> None:
    """Flip an organization's lifecycle status directly (model stores status, is_active is derived)."""
    organization_model = apps.get_model("organizations", "Organization")
    organization_model.objects.filter(id=org_id).update(status=status)


def _no_org_context() -> ExecutionContext:
    """A USER context missing an organization scope."""
    return ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=uuid.uuid4(),
        organization_id=None,
        correlation_id=uuid.uuid4(),
        actor_role="admin",
    )


@pytest.mark.django_db
class TestUpdateVendor:
    """Covers update_vendor and every field/validation branch."""

    def test_full_field_update(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v = create_vendor(CreateVendorInput(context=ctx, name="Full Update Vendor"))
        res = update_vendor(
            UpdateVendorInput(
                context=ctx,
                vendor_id=v.vendor_id,
                name="  Renamed Vendor  ",
                vendor_type=VendorType.SERVICES.value,
                tax_id="  TAX-NEW  ",
                country="ETHIOPIA",
                contact_name="  Abebe  ",
                email="  a@b.et  ",
                phone="  +251  ",
                address="  Addis  ",
                default_payment_terms="  Net 45  ",
                default_currency="  usd  ",
                verification_status="verified",
                notes="  preferred supplier  ",
            )
        )
        vendor = Vendor.objects.get(id=v.vendor_id)
        assert vendor.name == "Renamed Vendor"
        assert vendor.vendor_type == VendorType.SERVICES.value
        assert vendor.tax_id == "TAX-NEW"
        assert vendor.country == "ETH"  # truncated to 3 chars
        assert vendor.contact_name == "Abebe"
        assert vendor.email == "a@b.et"
        assert vendor.phone == "+251"
        assert vendor.address == "Addis"
        assert vendor.default_payment_terms == "Net 45"
        assert vendor.default_currency == "USD"
        assert vendor.verification_status == "verified"
        assert vendor.notes == "preferred supplier"
        assert res.verification_status == "verified"

    def test_currency_uppercased_without_payment_terms(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v = create_vendor(CreateVendorInput(context=ctx, name="Currency Vendor"))
        update_vendor(UpdateVendorInput(context=ctx, vendor_id=v.vendor_id, default_currency="  eur  "))
        assert Vendor.objects.get(id=v.vendor_id).default_currency == "EUR"

    def test_tax_id_dedup_and_clearing(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        create_vendor(CreateVendorInput(context=ctx, name="Tax Vendor A", tax_id="DUPE-TAX"))
        b = create_vendor(CreateVendorInput(context=ctx, name="Tax Vendor B"))

        update_vendor(UpdateVendorInput(context=ctx, vendor_id=b.vendor_id, tax_id="  UNIQUE-TAX  "))
        assert Vendor.objects.get(id=b.vendor_id).tax_id == "UNIQUE-TAX"

        with pytest.raises(ProcurementError, match="tax ID 'DUPE-TAX' already exists"):
            update_vendor(UpdateVendorInput(context=ctx, vendor_id=b.vendor_id, tax_id="DUPE-TAX"))

        # A blank tax id short-circuits the duplicate check and clears the field.
        update_vendor(UpdateVendorInput(context=ctx, vendor_id=b.vendor_id, tax_id="   "))
        assert Vendor.objects.get(id=b.vendor_id).tax_id == ""

    def test_empty_name_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v = create_vendor(CreateVendorInput(context=ctx, name="Named Vendor"))
        with pytest.raises(ProcurementError, match="Vendor name cannot be empty"):
            update_vendor(UpdateVendorInput(context=ctx, vendor_id=v.vendor_id, name="   "))

    def test_duplicate_name_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        create_vendor(CreateVendorInput(context=ctx, name="Taken Name"))
        other = create_vendor(CreateVendorInput(context=ctx, name="Free Name"))
        with pytest.raises(ProcurementError, match="already exists"):
            update_vendor(UpdateVendorInput(context=ctx, vendor_id=other.vendor_id, name="Taken Name"))

    def test_invalid_vendor_type_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v = create_vendor(CreateVendorInput(context=ctx, name="Type Vendor"))
        with pytest.raises(ProcurementError, match="Invalid vendor type"):
            update_vendor(UpdateVendorInput(context=ctx, vendor_id=v.vendor_id, vendor_type="bogus"))

    def test_invalid_verification_status_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v = create_vendor(CreateVendorInput(context=ctx, name="Verify Vendor"))
        with pytest.raises(ProcurementError, match="Invalid verification status"):
            update_vendor(UpdateVendorInput(context=ctx, vendor_id=v.vendor_id, verification_status="bogus"))

    def test_unknown_vendor_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(VendorNotFoundError):
            update_vendor(UpdateVendorInput(context=ctx, vendor_id=uuid.uuid4(), name="x"))

    def test_foreign_vendor_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        foreign = create_vendor(CreateVendorInput(context=_second_org_context(), name="Foreign Vendor"))
        with pytest.raises(VendorNotFoundError):
            update_vendor(UpdateVendorInput(context=ctx, vendor_id=foreign.vendor_id, name="x"))

    def test_missing_org_context_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v = create_vendor(CreateVendorInput(context=ctx, name="No Org Vendor"))
        with pytest.raises(ProcurementError, match="Organization context is required"):
            update_vendor(UpdateVendorInput(context=_no_org_context(), vendor_id=v.vendor_id, name="x"))

    def test_permission_denied_for_member(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        v = create_vendor(CreateVendorInput(context=ctx, name="Perm Vendor"))
        member_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=ctx.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="member",
        )
        with pytest.raises(PermissionDenied):
            update_vendor(UpdateVendorInput(context=member_ctx, vendor_id=v.vendor_id, name="x"))


@pytest.mark.django_db
class TestUpdateDraftRequisition:
    """Covers update_draft_requisition field/item branches and failure modes."""

    def _draft(self, ctx: ExecutionContext) -> uuid.UUID:
        req = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx,
                title="Draft Req",
                items=[
                    CreateRequisitionItemInput(
                        description="Item",
                        quantity=Decimal("5"),
                        unit="pcs",
                        estimated_unit_price=Decimal("2.00"),
                    )
                ],
            )
        )
        return req.requisition_id

    def test_currency_and_notes_without_title_or_items(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_id = self._draft(ctx)
        res = update_draft_requisition(
            UpdateDraftRequisitionInput(context=ctx, requisition_id=req_id, currency="  usd  ", notes="  hello  ")
        )
        req = PurchaseRequisition.objects.get(id=req_id)
        assert req.currency == "USD"
        assert req.notes == "hello"
        assert res.title == "Draft Req"  # title left untouched

    def test_title_update(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_id = self._draft(ctx)
        res = update_draft_requisition(
            UpdateDraftRequisitionInput(context=ctx, requisition_id=req_id, title="  New Title  ")
        )
        assert res.title == "New Title"
        assert PurchaseRequisition.objects.get(id=req_id).title == "New Title"

    def test_empty_title_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_id = self._draft(ctx)
        with pytest.raises(ProcurementError, match="title cannot be empty"):
            update_draft_requisition(UpdateDraftRequisitionInput(context=ctx, requisition_id=req_id, title="  "))

    def test_unknown_requisition_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(RequisitionNotFoundError):
            update_draft_requisition(UpdateDraftRequisitionInput(context=ctx, requisition_id=uuid.uuid4(), title="x"))

    def test_missing_org_context_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_id = self._draft(ctx)
        with pytest.raises(ProcurementError, match="Organization context is required"):
            update_draft_requisition(
                UpdateDraftRequisitionInput(context=_no_org_context(), requisition_id=req_id, title="x")
            )

    def test_empty_item_description_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_id = self._draft(ctx)
        with pytest.raises(ProcurementError, match="description cannot be empty"):
            update_draft_requisition(
                UpdateDraftRequisitionInput(
                    context=ctx,
                    requisition_id=req_id,
                    items=[CreateRequisitionItemInput(description="  ", quantity=Decimal("1"))],
                )
            )

    def test_non_positive_item_quantity_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_id = self._draft(ctx)
        with pytest.raises(ProcurementError, match="quantity must be greater than zero"):
            update_draft_requisition(
                UpdateDraftRequisitionInput(
                    context=ctx,
                    requisition_id=req_id,
                    items=[CreateRequisitionItemInput(description="Zero", quantity=Decimal("0"))],
                )
            )

    def test_negative_item_price_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_id = self._draft(ctx)
        with pytest.raises(ProcurementError, match="unit price cannot be negative"):
            update_draft_requisition(
                UpdateDraftRequisitionInput(
                    context=ctx,
                    requisition_id=req_id,
                    items=[
                        CreateRequisitionItemInput(
                            description="Negative", quantity=Decimal("1"), estimated_unit_price=Decimal("-1")
                        )
                    ],
                )
            )

    def test_item_with_program_activity_and_department(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_id = self._draft(ctx)
        prog = create_program(CreateProgramInput(context=ctx, name="Prog", description=""))
        project = create_project(CreateProjectInput(context=ctx, program_id=prog.program_id, name="Project"))
        act = create_project_activity(
            CreateProjectActivityInput(context=ctx, project_id=project.project_id, name="Activity")
        )
        dept = create_department(CreateDepartmentInput(context=ctx, name="Dept", code="D1"))

        update_draft_requisition(
            UpdateDraftRequisitionInput(
                context=ctx,
                requisition_id=req_id,
                items=[
                    CreateRequisitionItemInput(
                        description="Linked Item",
                        quantity=Decimal("3"),
                        unit="pcs",
                        estimated_unit_price=Decimal("1.00"),
                        program_id=prog.program_id,
                        activity_id=act.activity_id,
                        department_id=dept.department_id,
                    )
                ],
            )
        )
        item = RequisitionItem.objects.get(requisition_id=req_id)
        assert item.program_id == prog.program_id
        assert item.activity_id == act.activity_id
        assert item.department_id == dept.department_id

    def test_item_program_from_other_org_rejected(
        self, org_context: tuple[uuid.UUID, ExecutionContext], monkeypatch: pytest.MonkeyPatch
    ):
        _, ctx = org_context
        req_id = self._draft(ctx)
        # The public lookup is org-scoped, so the defensive mismatch guard is only reachable
        # when the dependency reports a foreign organization.
        monkeypatch.setattr(
            "abren_one.modules.procurement.application.commands.update_draft_requisition.get_program",
            lambda **_: SimpleNamespace(organization_id=uuid.uuid4()),
        )
        with pytest.raises(ProcurementError, match="Referenced program does not belong to this organization"):
            update_draft_requisition(
                UpdateDraftRequisitionInput(
                    context=ctx,
                    requisition_id=req_id,
                    items=[
                        CreateRequisitionItemInput(
                            description="Foreign Program",
                            quantity=Decimal("1"),
                            estimated_unit_price=Decimal("1.00"),
                            program_id=uuid.uuid4(),
                        )
                    ],
                )
            )

    def test_item_activity_from_other_org_rejected(
        self, org_context: tuple[uuid.UUID, ExecutionContext], monkeypatch: pytest.MonkeyPatch
    ):
        _, ctx = org_context
        req_id = self._draft(ctx)
        monkeypatch.setattr(
            "abren_one.modules.procurement.application.commands.update_draft_requisition.get_project_activity",
            lambda **_: SimpleNamespace(organization_id=uuid.uuid4()),
        )
        with pytest.raises(ProcurementError, match="Referenced activity does not belong to this organization"):
            update_draft_requisition(
                UpdateDraftRequisitionInput(
                    context=ctx,
                    requisition_id=req_id,
                    items=[
                        CreateRequisitionItemInput(
                            description="Foreign Activity",
                            quantity=Decimal("1"),
                            estimated_unit_price=Decimal("1.00"),
                            activity_id=uuid.uuid4(),
                        )
                    ],
                )
            )

    def test_item_department_from_other_org_rejected(
        self, org_context: tuple[uuid.UUID, ExecutionContext], monkeypatch: pytest.MonkeyPatch
    ):
        _, ctx = org_context
        req_id = self._draft(ctx)
        monkeypatch.setattr(
            "abren_one.modules.procurement.application.commands.update_draft_requisition.get_department",
            lambda **_: SimpleNamespace(organization_id=uuid.uuid4()),
        )
        with pytest.raises(ProcurementError, match="Referenced department does not belong to this organization"):
            update_draft_requisition(
                UpdateDraftRequisitionInput(
                    context=ctx,
                    requisition_id=req_id,
                    items=[
                        CreateRequisitionItemInput(
                            description="Foreign Department",
                            quantity=Decimal("1"),
                            estimated_unit_price=Decimal("1.00"),
                            department_id=uuid.uuid4(),
                        )
                    ],
                )
            )

    def test_permission_denied_for_member(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        req_id = self._draft(ctx)
        member_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=ctx.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="member",
        )
        with pytest.raises(PermissionDenied):
            update_draft_requisition(UpdateDraftRequisitionInput(context=member_ctx, requisition_id=req_id, title="x"))


@pytest.mark.django_db
class TestCreatePurchaseRequisitionValidation:
    """Covers create_purchase_requisition guard clauses and soft-reference checks."""

    def test_missing_org_context_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        with pytest.raises(ProcurementError, match="Organization context is required"):
            create_purchase_requisition(CreatePurchaseRequisitionInput(context=_no_org_context(), title="T"))

    def test_missing_actor_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        no_actor_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=None,
            organization_id=ctx.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        with pytest.raises(ProcurementError, match="Actor ID is required"):
            create_purchase_requisition(CreatePurchaseRequisitionInput(context=no_actor_ctx, title="T"))

    def test_inactive_organization_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        _set_org_status(org_id, "suspended")
        with pytest.raises(ProcurementError, match="inactive organization"):
            create_purchase_requisition(CreatePurchaseRequisitionInput(context=ctx, title="T"))

    def test_empty_title_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(ProcurementError, match="title cannot be empty"):
            create_purchase_requisition(CreatePurchaseRequisitionInput(context=ctx, title="   "))

    def test_empty_item_description_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(ProcurementError, match="Item description cannot be empty"):
            create_purchase_requisition(
                CreatePurchaseRequisitionInput(
                    context=ctx,
                    title="T",
                    items=[CreateRequisitionItemInput(description="  ", quantity=Decimal("1"))],
                )
            )

    def test_non_positive_item_quantity_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(ProcurementError, match="Item quantity must be greater than zero"):
            create_purchase_requisition(
                CreatePurchaseRequisitionInput(
                    context=ctx,
                    title="T",
                    items=[CreateRequisitionItemInput(description="Zero", quantity=Decimal("0"))],
                )
            )

    def test_negative_item_price_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(ProcurementError, match="Item estimated unit price cannot be negative"):
            create_purchase_requisition(
                CreatePurchaseRequisitionInput(
                    context=ctx,
                    title="T",
                    items=[
                        CreateRequisitionItemInput(
                            description="Negative", quantity=Decimal("1"), estimated_unit_price=Decimal("-1")
                        )
                    ],
                )
            )

    def test_item_with_activity_and_department(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        prog = create_program(CreateProgramInput(context=ctx, name="Prog", description=""))
        project = create_project(CreateProjectInput(context=ctx, program_id=prog.program_id, name="Project"))
        act = create_project_activity(
            CreateProjectActivityInput(context=ctx, project_id=project.project_id, name="Activity")
        )
        dept = create_department(CreateDepartmentInput(context=ctx, name="Dept", code="DC1"))

        res = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx,
                title="Linked Requisition",
                items=[
                    CreateRequisitionItemInput(
                        description="Linked",
                        quantity=Decimal("1"),
                        estimated_unit_price=Decimal("1.00"),
                        activity_id=act.activity_id,
                        department_id=dept.department_id,
                    )
                ],
            )
        )
        item = RequisitionItem.objects.get(requisition_id=res.requisition_id)
        assert item.activity_id == act.activity_id
        assert item.department_id == dept.department_id

    def test_item_program_from_other_org_rejected(
        self, org_context: tuple[uuid.UUID, ExecutionContext], monkeypatch: pytest.MonkeyPatch
    ):
        _, ctx = org_context
        # The public lookup is org-scoped, so the defensive mismatch guard is only reachable
        # when the dependency reports a foreign organization.
        monkeypatch.setattr(
            "abren_one.modules.procurement.application.commands.create_purchase_requisition.get_program",
            lambda **_: SimpleNamespace(organization_id=uuid.uuid4()),
        )
        with pytest.raises(ProcurementError, match="Referenced program does not belong to this organization"):
            create_purchase_requisition(
                CreatePurchaseRequisitionInput(
                    context=ctx,
                    title="Foreign Program",
                    items=[
                        CreateRequisitionItemInput(
                            description="Item",
                            quantity=Decimal("1"),
                            estimated_unit_price=Decimal("1.00"),
                            program_id=uuid.uuid4(),
                        )
                    ],
                )
            )

    def test_item_activity_from_other_org_rejected(
        self, org_context: tuple[uuid.UUID, ExecutionContext], monkeypatch: pytest.MonkeyPatch
    ):
        _, ctx = org_context
        monkeypatch.setattr(
            "abren_one.modules.procurement.application.commands.create_purchase_requisition.get_project_activity",
            lambda **_: SimpleNamespace(organization_id=uuid.uuid4()),
        )
        with pytest.raises(ProcurementError, match="Referenced activity does not belong to this organization"):
            create_purchase_requisition(
                CreatePurchaseRequisitionInput(
                    context=ctx,
                    title="Foreign Activity",
                    items=[
                        CreateRequisitionItemInput(
                            description="Item",
                            quantity=Decimal("1"),
                            estimated_unit_price=Decimal("1.00"),
                            activity_id=uuid.uuid4(),
                        )
                    ],
                )
            )

    def test_item_department_from_other_org_rejected(
        self, org_context: tuple[uuid.UUID, ExecutionContext], monkeypatch: pytest.MonkeyPatch
    ):
        _, ctx = org_context
        monkeypatch.setattr(
            "abren_one.modules.procurement.application.commands.create_purchase_requisition.get_department",
            lambda **_: SimpleNamespace(organization_id=uuid.uuid4()),
        )
        with pytest.raises(ProcurementError, match="Referenced department does not belong to this organization"):
            create_purchase_requisition(
                CreatePurchaseRequisitionInput(
                    context=ctx,
                    title="Foreign Department",
                    items=[
                        CreateRequisitionItemInput(
                            description="Item",
                            quantity=Decimal("1"),
                            estimated_unit_price=Decimal("1.00"),
                            department_id=uuid.uuid4(),
                        )
                    ],
                )
            )


@pytest.mark.django_db
class TestRecordGoodsReceiptBranches:
    """Covers record_goods_receipt guard clauses, correction path, and item mismatch branches."""

    def _issued_order(self, ctx: ExecutionContext, quantity: Decimal = Decimal("100")):
        vendor_res = create_vendor(CreateVendorInput(context=ctx, name=f"Vendor {uuid.uuid4().hex[:6]}"))
        po_res = create_purchase_order(
            CreatePurchaseOrderInput(
                context=ctx,
                vendor_id=vendor_res.vendor_id,
                items=[
                    CreatePurchaseOrderItemInput(
                        description=f"Item {uuid.uuid4().hex[:4]}",
                        quantity=quantity,
                        unit="pcs",
                        unit_price=Decimal("1.00"),
                    )
                ],
            )
        )
        issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=po_res.order_id))
        order = PurchaseOrder.objects.get(id=po_res.order_id)
        item = order.items.first()
        assert item is not None
        return order, item

    def test_missing_org_context_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order, item = self._issued_order(ctx)
        with pytest.raises(ProcurementError, match="Organization context is required"):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=_no_org_context(),
                    purchase_order_id=order.id,
                    received_date=date.today(),
                    items=[RecordReceiptItemInput(po_item_id=item.id, quantity_received=Decimal("1"))],
                )
            )

    def test_missing_actor_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order, item = self._issued_order(ctx)
        no_actor_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=None,
            organization_id=ctx.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        with pytest.raises(ProcurementError, match="Actor ID is required"):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=no_actor_ctx,
                    purchase_order_id=order.id,
                    received_date=date.today(),
                    items=[RecordReceiptItemInput(po_item_id=item.id, quantity_received=Decimal("1"))],
                )
            )

    def test_inactive_organization_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        order, item = self._issued_order(ctx)
        _set_org_status(org_id, "suspended")
        with pytest.raises(ProcurementError, match="inactive organization"):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=ctx,
                    purchase_order_id=order.id,
                    received_date=date.today(),
                    items=[RecordReceiptItemInput(po_item_id=item.id, quantity_received=Decimal("1"))],
                )
            )

    def test_unknown_purchase_order_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(PurchaseOrderNotFoundError):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=ctx,
                    purchase_order_id=uuid.uuid4(),
                    received_date=date.today(),
                    items=[RecordReceiptItemInput(po_item_id=uuid.uuid4(), quantity_received=Decimal("1"))],
                )
            )

    def test_foreign_purchase_order_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order, item = self._issued_order(_second_org_context())
        with pytest.raises(OrganizationMismatchError):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=ctx,
                    purchase_order_id=order.id,
                    received_date=date.today(),
                    items=[RecordReceiptItemInput(po_item_id=item.id, quantity_received=Decimal("1"))],
                )
            )

    def test_invalid_receipt_type_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order, item = self._issued_order(ctx)
        with pytest.raises(ProcurementError, match="Invalid receipt type"):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=ctx,
                    purchase_order_id=order.id,
                    received_date=date.today(),
                    receipt_type="bogus",
                    items=[RecordReceiptItemInput(po_item_id=item.id, quantity_received=Decimal("1"))],
                )
            )

    def test_no_items_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order, _ = self._issued_order(ctx)
        with pytest.raises(ProcurementError, match="at least one item"):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=ctx,
                    purchase_order_id=order.id,
                    received_date=date.today(),
                    items=[],
                )
            )

    def test_unknown_po_item_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order, _ = self._issued_order(ctx)
        with pytest.raises(ProcurementError, match="Purchase order item not found"):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=ctx,
                    purchase_order_id=order.id,
                    received_date=date.today(),
                    items=[RecordReceiptItemInput(po_item_id=uuid.uuid4(), quantity_received=Decimal("1"))],
                )
            )

    def test_po_item_from_other_order_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_a, _ = self._issued_order(ctx)
        _, item_b = self._issued_order(ctx)
        with pytest.raises(OrganizationMismatchError):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=ctx,
                    purchase_order_id=order_a.id,
                    received_date=date.today(),
                    items=[RecordReceiptItemInput(po_item_id=item_b.id, quantity_received=Decimal("1"))],
                )
            )

    def test_correction_paths(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        order_a, item_a = self._issued_order(ctx)
        order_b, item_b = self._issued_order(ctx)

        original = record_goods_receipt(
            RecordGoodsReceiptInput(
                context=ctx,
                purchase_order_id=order_a.id,
                received_date=date.today(),
                items=[RecordReceiptItemInput(po_item_id=item_a.id, quantity_received=Decimal("5"))],
            )
        )

        # Happy path: correction referencing a GRN of the same order.
        correction = record_goods_receipt(
            RecordGoodsReceiptInput(
                context=ctx,
                purchase_order_id=order_a.id,
                received_date=date.today(),
                is_correction=True,
                corrects_id=original.receipt_id,
                items=[RecordReceiptItemInput(po_item_id=item_a.id, quantity_received=Decimal("1"))],
            )
        )
        grn = GoodsReceiptNote.objects.get(id=correction.receipt_id)
        assert grn.is_correction is True
        assert grn.corrects_id == original.receipt_id

        # A correction that points at a different order's GRN is rejected.
        with pytest.raises(ProcurementError, match="same purchase order"):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=ctx,
                    purchase_order_id=order_b.id,
                    received_date=date.today(),
                    is_correction=True,
                    corrects_id=original.receipt_id,
                    items=[RecordReceiptItemInput(po_item_id=item_b.id, quantity_received=Decimal("1"))],
                )
            )

        # A correction that points at an unknown GRN is rejected.
        with pytest.raises(GoodsReceiptNotFoundError):
            record_goods_receipt(
                RecordGoodsReceiptInput(
                    context=ctx,
                    purchase_order_id=order_a.id,
                    received_date=date.today(),
                    is_correction=True,
                    corrects_id=uuid.uuid4(),
                    items=[RecordReceiptItemInput(po_item_id=item_a.id, quantity_received=Decimal("1"))],
                )
            )


@pytest.mark.django_db
class TestProcurementCommandGuardBranches:
    """Covers remaining negative/error guard branches in vendor, PO, and GRN inspection commands."""

    def _no_org_ctx(self) -> ExecutionContext:
        return ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

    def _no_actor_ctx(self, org_id: uuid.UUID) -> ExecutionContext:
        return ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=None,
            organization_id=org_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

    def _second_org_ctx(self) -> ExecutionContext:
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        other_org = create_organization(
            CreateOrganizationInput(
                context=init_ctx,
                name=f"Other Proc Org {uuid.uuid4().hex[:6]}",
                slug=f"other-proc-{uuid.uuid4().hex[:6]}",
            )
        )
        return ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=other_org.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

    def test_create_vendor_guard_branches(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        with pytest.raises(ProcurementError, match="Organization context is required"):
            create_vendor(CreateVendorInput(context=self._no_org_ctx(), name="V"))
        with pytest.raises(ProcurementError, match="Vendor name cannot be empty"):
            create_vendor(CreateVendorInput(context=ctx, name="   "))
        with pytest.raises(ProcurementError, match="Invalid vendor type"):
            create_vendor(CreateVendorInput(context=ctx, name="Bad Type", vendor_type="aliens"))

        apps.get_model("organizations", "Organization").objects.filter(id=org_id).update(status="suspended")
        with pytest.raises(ProcurementError, match="inactive organization"):
            create_vendor(CreateVendorInput(context=ctx, name="Frozen Org Vendor"))

    def test_create_purchase_order_guard_branches(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        other_ctx = self._second_org_ctx()

        with pytest.raises(ProcurementError, match="Organization context is required"):
            create_purchase_order(CreatePurchaseOrderInput(context=self._no_org_ctx(), vendor_id=uuid.uuid4()))

        with pytest.raises(VendorNotFoundError):
            create_purchase_order(CreatePurchaseOrderInput(context=ctx, vendor_id=uuid.uuid4()))

        other_vendor = create_vendor(CreateVendorInput(context=other_ctx, name="Other Org Vendor"))
        with pytest.raises(OrganizationMismatchError):
            create_purchase_order(CreatePurchaseOrderInput(context=ctx, vendor_id=other_vendor.vendor_id))

        vendor = create_vendor(CreateVendorInput(context=ctx, name="PO Guard Vendor"))

        # Unknown requisition
        with pytest.raises(RequisitionNotFoundError):
            create_purchase_order(
                CreatePurchaseOrderInput(context=ctx, vendor_id=vendor.vendor_id, requisition_id=uuid.uuid4())
            )

        # Foreign org requisition
        other_req = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=other_ctx,
                title="Other Req",
                items=[
                    CreateRequisitionItemInput(
                        description="X", quantity=Decimal("2"), estimated_unit_price=Decimal("5")
                    )
                ],
            )
        )
        with pytest.raises(OrganizationMismatchError):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx, vendor_id=vendor.vendor_id, requisition_id=other_req.requisition_id
                )
            )

        # Draft (unapproved) requisition
        draft_req = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx,
                title="Draft Req",
                items=[
                    CreateRequisitionItemInput(
                        description="Item", quantity=Decimal("2"), estimated_unit_price=Decimal("5")
                    )
                ],
            )
        )
        with pytest.raises(ProcurementError, match="approved requisition"):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx, vendor_id=vendor.vendor_id, requisition_id=draft_req.requisition_id
                )
            )

        # Item validation errors
        with pytest.raises(ProcurementError, match="description cannot be empty"):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx,
                    vendor_id=vendor.vendor_id,
                    items=[CreatePurchaseOrderItemInput(description="   ", quantity=Decimal("1"))],
                )
            )
        with pytest.raises(ProcurementError, match="quantity must be greater than zero"):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx,
                    vendor_id=vendor.vendor_id,
                    items=[CreatePurchaseOrderItemInput(description="Item", quantity=Decimal("0"))],
                )
            )
        with pytest.raises(ProcurementError, match="unit price cannot be negative"):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx,
                    vendor_id=vendor.vendor_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Item",
                            quantity=Decimal("1"),
                            unit_price=Decimal("-1.00"),
                        )
                    ],
                )
            )

        # Allocation validation errors (unknown, foreign org, wrong requisition)
        other_req_item = RequisitionItem.objects.get(requisition_id=other_req.requisition_id)
        with pytest.raises(ProcurementError, match="Requisition item not found"):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx,
                    vendor_id=vendor.vendor_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Item",
                            quantity=Decimal("1"),
                            allocations=[
                                CreateAllocationInput(requisition_item_id=uuid.uuid4(), allocated_quantity=Decimal("1"))
                            ],
                        )
                    ],
                )
            )
        with pytest.raises(OrganizationMismatchError):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx,
                    vendor_id=vendor.vendor_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Item",
                            quantity=Decimal("1"),
                            allocations=[
                                CreateAllocationInput(
                                    requisition_item_id=other_req_item.id,
                                    allocated_quantity=Decimal("1"),
                                )
                            ],
                        )
                    ],
                )
            )

        # Approved req A, allocating req B's item
        approver_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org_id,
            correlation_id=uuid.uuid4(),
            actor_role="owner",
        )
        req_a = create_purchase_requisition(
            CreatePurchaseRequisitionInput(
                context=ctx,
                title="Approved Req A",
                items=[
                    CreateRequisitionItemInput(
                        description="A", quantity=Decimal("5"), estimated_unit_price=Decimal("1")
                    )
                ],
            )
        )
        submit_purchase_requisition(SubmitPurchaseRequisitionInput(context=ctx, requisition_id=req_a.requisition_id))
        approve_purchase_requisition(
            ApprovePurchaseRequisitionInput(context=approver_ctx, requisition_id=req_a.requisition_id)
        )
        draft_req_item = RequisitionItem.objects.get(requisition_id=draft_req.requisition_id)
        with pytest.raises(ProcurementError, match="does not belong to the selected requisition"):
            create_purchase_order(
                CreatePurchaseOrderInput(
                    context=ctx,
                    vendor_id=vendor.vendor_id,
                    requisition_id=req_a.requisition_id,
                    items=[
                        CreatePurchaseOrderItemInput(
                            description="Item",
                            quantity=Decimal("1"),
                            allocations=[
                                CreateAllocationInput(
                                    requisition_item_id=draft_req_item.id,
                                    allocated_quantity=Decimal("1"),
                                )
                            ],
                        )
                    ],
                )
            )

        # Inactive organization
        apps.get_model("organizations", "Organization").objects.filter(id=org_id).update(status="suspended")
        with pytest.raises(ProcurementError, match="inactive organization"):
            create_purchase_order(CreatePurchaseOrderInput(context=ctx, vendor_id=vendor.vendor_id))

    def test_issue_cancel_and_inspect_guard_branches(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        with pytest.raises(ProcurementError, match="Organization context is required"):
            issue_purchase_order(IssuePurchaseOrderInput(context=self._no_org_ctx(), order_id=uuid.uuid4()))
        with pytest.raises(ProcurementError, match="Actor ID is required"):
            issue_purchase_order(IssuePurchaseOrderInput(context=self._no_actor_ctx(org_id), order_id=uuid.uuid4()))
        with pytest.raises(PurchaseOrderNotFoundError):
            issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=uuid.uuid4()))

        vendor = create_vendor(CreateVendorInput(context=ctx, name="Empty PO Vendor"))
        empty_po = create_purchase_order(CreatePurchaseOrderInput(context=ctx, vendor_id=vendor.vendor_id, items=[]))
        with pytest.raises(ProcurementError, match="no items"):
            issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=empty_po.order_id))

        # Cancel guards
        with pytest.raises(ProcurementError, match="Organization context is required"):
            cancel_purchase_order(
                CancelPurchaseOrderInput(context=self._no_org_ctx(), order_id=uuid.uuid4(), cancellation_reason="x")
            )
        with pytest.raises(ProcurementError, match="Actor ID is required"):
            cancel_purchase_order(
                CancelPurchaseOrderInput(
                    context=self._no_actor_ctx(org_id),
                    order_id=uuid.uuid4(),
                    cancellation_reason="x",
                )
            )
        with pytest.raises(ProcurementError, match="Cancellation reason cannot be empty"):
            cancel_purchase_order(
                CancelPurchaseOrderInput(context=ctx, order_id=uuid.uuid4(), cancellation_reason="   ")
            )
        with pytest.raises(PurchaseOrderNotFoundError):
            cancel_purchase_order(
                CancelPurchaseOrderInput(context=ctx, order_id=uuid.uuid4(), cancellation_reason="missing")
            )

        # Inspect GRN guards
        with pytest.raises(ProcurementError, match="Organization context is required"):
            inspect_goods_receipt(
                InspectGoodsReceiptInput(context=self._no_org_ctx(), receipt_id=uuid.uuid4(), inspections=[])
            )
        with pytest.raises(GoodsReceiptNotFoundError):
            inspect_goods_receipt(InspectGoodsReceiptInput(context=ctx, receipt_id=uuid.uuid4(), inspections=[]))

        po = create_purchase_order(
            CreatePurchaseOrderInput(
                context=ctx,
                vendor_id=vendor.vendor_id,
                items=[CreatePurchaseOrderItemInput(description="Box", quantity=Decimal("5"), unit_price=Decimal("2"))],
            )
        )
        issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=po.order_id))
        po_item = PurchaseOrder.objects.get(id=po.order_id).items.first()
        assert po_item is not None
        grn1 = record_goods_receipt(
            RecordGoodsReceiptInput(
                context=ctx,
                purchase_order_id=po.order_id,
                received_date=date.today(),
                items=[RecordReceiptItemInput(po_item_id=po_item.id, quantity_received=Decimal("2"))],
            )
        )
        grn2 = record_goods_receipt(
            RecordGoodsReceiptInput(
                context=ctx,
                purchase_order_id=po.order_id,
                received_date=date.today(),
                items=[RecordReceiptItemInput(po_item_id=po_item.id, quantity_received=Decimal("2"))],
            )
        )
        grn2_item = GoodsReceiptNote.objects.get(id=grn2.receipt_id).items.first()
        assert grn2_item is not None

        with pytest.raises(ProcurementError, match="At least one inspection item"):
            inspect_goods_receipt(InspectGoodsReceiptInput(context=ctx, receipt_id=grn1.receipt_id, inspections=[]))
        with pytest.raises(ProcurementError, match="Goods receipt item not found"):
            inspect_goods_receipt(
                InspectGoodsReceiptInput(
                    context=ctx,
                    receipt_id=grn1.receipt_id,
                    inspections=[
                        InspectReceiptItemInput(
                            grn_item_id=uuid.uuid4(),
                            quantity_accepted=Decimal("1"),
                            quantity_rejected=Decimal("0"),
                        )
                    ],
                )
            )
        with pytest.raises(OrganizationMismatchError):
            inspect_goods_receipt(
                InspectGoodsReceiptInput(
                    context=ctx,
                    receipt_id=grn1.receipt_id,
                    inspections=[
                        InspectReceiptItemInput(
                            grn_item_id=grn2_item.id,
                            quantity_accepted=Decimal("2"),
                            quantity_rejected=Decimal("0"),
                        )
                    ],
                )
            )
