"""Registers the ported modules (imported once by the API)."""
from .registry import MODULES
from .sd import compute_sd
from .smt_fill import compute_smt_fill
from .smt_swing import compute_smt_swing
from .ssmt import compute_ssmt

MODULES.update({
    "sd": compute_sd,
    "smt_fill": compute_smt_fill,
    "ssmt": compute_ssmt,
    "smt_swing": compute_smt_swing,
})
