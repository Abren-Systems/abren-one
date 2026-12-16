import uuid

from django.db import models

from abren_one.platform.common.models import OrgOwnedMixin, TimestampMixin


class FiscalPeriodClose(OrgOwnedMixin, TimestampMixin, models.Model):
    """Records that a monthly fiscal period has been closed for an organization.

    Existence of a row means the period is closed: no journal entry may be posted
    into a closed period. Reopening a period removes the row (the close and reopen
    transitions are captured as audit events, not as column states).
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    fiscal_year_label = models.CharField(max_length=20)
    period_number = models.PositiveSmallIntegerField()
    closed_by = models.UUIDField(null=True, blank=True)

    class Meta:
        db_table = "finance_fiscal_period_close"
        ordering = ["fiscal_year_label", "period_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "fiscal_year_label", "period_number"],
                name="unique_fiscal_period_close_per_org",
            )
        ]

    def __str__(self) -> str:
        return f"{self.fiscal_year_label} P{self.period_number} [closed]"
