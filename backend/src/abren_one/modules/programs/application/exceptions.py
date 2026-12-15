"""Application-level exceptions for the Programs module (§2.2)."""

from abren_one.modules.programs.domain.exceptions import (
    InvalidProgramTransitionError,
    InvalidProjectActivityTransitionError,
    InvalidProjectTransitionError,
    ProgramError,
    ProgramNotFoundError,
    ProjectActivityNotFoundError,
    ProjectNotFoundError,
)

__all__ = [
    "InvalidProgramTransitionError",
    "InvalidProjectActivityTransitionError",
    "InvalidProjectTransitionError",
    "ProgramError",
    "ProgramNotFoundError",
    "ProjectActivityNotFoundError",
    "ProjectNotFoundError",
]
