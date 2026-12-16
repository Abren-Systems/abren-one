import uuid
from typing import TYPE_CHECKING

from django.db import models

from abren_one.modules.finance.domain.exceptions import ImmutableJournalEntryError
from abren_one.modules.finance.domain.value_objects import JournalEntryStatus
from abren_one.platform.common.models import (
    ImmutableRecordMixin,
    OrgOwnedMixin,
    TimestampMixin,
)

if TYPE_CHECKING:
    from django.db.models.manager import RelatedManager

    from abren_one.modules.finance.models.journal_line import JournalLine


class JournalEntry(OrgOwnedMixin, TimestampMixin, ImmutableRecordMixin):
    """A balanced accounting journal entry in the general ledger (§4.1, §4.4)."""

    immutable_error_class = ImmutableJournalEntryError

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    entry_number = models.CharField(max_length=100)
    entry_date = models.DateField(db_index=True)
    memo = models.TextField(blank=True, default="")
    currency = models.CharField(max_length=3, default="ETB")
    status = models.CharField(
        max_length=30,
        choices=[(s.value, s.name) for s in JournalEntryStatus],
        default=JournalEntryStatus.DRAFT.value,
        db_index=True,
    )
    posted_at = models.DateTimeField(null=True, blank=True)
    posted_by = models.UUIDField(null=True, blank=True)
    source_document = models.CharField(max_length=255, blank=True, default="")
    reversal_of = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reversed_by_entries",
    )

    # Soft cross-module references (§4.4)
    program_id = models.UUIDField(null=True, blank=True, db_index=True)
    grant_id = models.UUIDField(null=True, blank=True, db_index=True)
    donation_id = models.UUIDField(null=True, blank=True, db_index=True)

    if TYPE_CHECKING:
        lines: RelatedManager[JournalLine]

    class Meta:
        db_table = "finance_journal_entry"
        ordering = ["-entry_date", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "entry_number"],
                name="unique_journal_entry_number_per_org",
            )
        ]

    def __str__(self) -> str:
        return f"{self.entry_number} [{self.status}] {self.memo[:40]}"

    def save(self, *args, **kwargs):
        if not self._state.adding:
            orig = JournalEntry.objects.filter(pk=self.pk).values("status").first()
            if orig is not None:
                orig_status = orig["status"]
                if orig_status == JournalEntryStatus.REVERSED.value:
                    raise ImmutableJournalEntryError(
                        f"Reversed journal entry '{self.entry_number}' is permanently immutable (§4.1, §6.2)."
                    )
                if orig_status == JournalEntryStatus.POSTED.value and self.status != JournalEntryStatus.REVERSED.value:
                    raise ImmutableJournalEntryError(
                        f"Posted journal entry '{self.entry_number}' cannot be modified (§4.1, §6.2)."
                    )
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        if self.status in (JournalEntryStatus.POSTED.value, JournalEntryStatus.REVERSED.value):
            raise ImmutableJournalEntryError(
                f"Posted or reversed journal entry '{self.entry_number}' cannot be deleted (§4.1, §6.2)."
            )
        return super().delete(*args, **kwargs)
