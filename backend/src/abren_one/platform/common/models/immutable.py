"""Bulk-mutation guards for append-only ledger models.

The stock ledger and the general journal are Abren One's system of record: a
posted row may never be rewritten or removed. Each model protects single
instances with ``save()``/``delete()`` overrides, but the bulk ORM paths
(``QuerySet.update()``, ``bulk_update()``, ``delete()``) compile straight to SQL
and never call the model, so they silently bypass every one of those guards.

:class:`ImmutableQuerySet` closes that hole. It is deliberately platform-level
and knows nothing about any business module: each model names its own exception
via ``immutable_error_class``.
"""

from __future__ import annotations

from typing import Any, ClassVar, Self, TypeVar

from django.db import models

from abren_one.platform.common.exceptions import ImmutableRecordError

_ModelT = TypeVar("_ModelT", bound=models.Model)


class ImmutableQuerySet(models.QuerySet[_ModelT]):
    """A QuerySet that refuses to mutate persisted rows in bulk.

    ``update()`` and ``bulk_update()`` are always rejected: no legitimate caller
    rewrites a ledger row in bulk, so allowing them can only mean corruption.
    ``delete()`` is rejected only when the model declares
    ``immutable_bulk_delete = True`` — i.e. the model has no mutable state at
    all and its instance-level ``delete()`` always raises (append-only entries).
    """

    def _reject(self, action: str) -> ImmutableRecordError:
        error_class = getattr(self.model, "immutable_error_class", ImmutableRecordError)
        return error_class(f"{self.model.__name__} rows are immutable and cannot be {action}.")

    def update(self, **kwargs: Any) -> int:
        raise self._reject("updated in bulk")

    def bulk_update(self, objs: Any, fields: Any, batch_size: int | None = None) -> int:
        raise self._reject("updated in bulk")

    def delete(self) -> tuple[int, dict[str, int]]:
        if getattr(self.model, "immutable_bulk_delete", False):
            raise self._reject("deleted in bulk")
        return super().delete()


class ImmutableManager(models.Manager[_ModelT, ImmutableQuerySet[_ModelT]]):
    """Manager that hands out :class:`ImmutableQuerySet`.

    ``Manager.from_queryset`` is the usual way to pair a manager with a custom
    queryset, but it creates the class dynamically, which a static type checker
    cannot resolve. Overriding ``get_queryset`` — and re-exposing the three bulk
    mutators so ``Model.objects.update(...)`` is guarded too — keeps the same
    behaviour with a real, analysable class.
    """

    def get_queryset(self) -> ImmutableQuerySet[_ModelT]:
        return ImmutableQuerySet(self.model, using=self._db)

    def update(self, **kwargs: Any) -> int:
        return self.get_queryset().update(**kwargs)

    def bulk_update(self, objs: Any, fields: Any, batch_size: int | None = None) -> int:
        return self.get_queryset().bulk_update(objs, fields, batch_size=batch_size)

    def delete(self) -> tuple[int, dict[str, int]]:
        return self.get_queryset().delete()


class ImmutableRecordMixin(models.Model):
    """Attach the bulk-mutation guard to a model.

    Concrete models should declare ``immutable_error_class`` (their module's
    domain exception) and, when every row is append-only,
    ``immutable_bulk_delete = True``.
    """

    objects: ClassVar[ImmutableManager[Self]] = ImmutableManager()

    class Meta:
        abstract = True


__all__ = ["ImmutableManager", "ImmutableQuerySet", "ImmutableRecordMixin"]
