"""Registers the ported modules (imported once by the API)."""
from .registry import MODULES
from .sd import compute_sd
from .smt_fill import compute_smt_fill

MODULES.update({
    "sd": compute_sd,
    "smt_fill": compute_smt_fill,
})
