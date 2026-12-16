from abren_one.platform.common.exceptions import DomainError, NotFoundError


class FundraisingError(DomainError):
    """Base domain exception for the Fundraising module."""


class DonorNotFoundError(NotFoundError, FundraisingError):
    """Raised when a donor cannot be found within the active organization."""


class GrantNotFoundError(NotFoundError, FundraisingError):
    """Raised when a grant cannot be found within the active organization."""


class DonationNotFoundError(NotFoundError, FundraisingError):
    """Raised when a donation cannot be found within the active organization."""


class InvalidDonationAmountError(FundraisingError):
    """Raised when a donation amount is invalid (e.g. <= 0)."""


class InvalidStateTransitionError(FundraisingError):
    """Raised when an entity state transition is disallowed."""


class ImmutableDonationError(FundraisingError):
    """Raised when a recorded donation is rewritten or erased.

    A donation is the source document behind a frozen general-ledger entry, so
    it is written once: corrections are recorded as new documents, never by
    editing the original.
    """


class InactiveDonorError(FundraisingError):
    """Raised when attempting to record a donation or grant against an inactive donor."""


class GrantMismatchError(FundraisingError):
    """Raised when a grant does not match the organization or donor context."""
