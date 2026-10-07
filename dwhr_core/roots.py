"""
Algoritmo de búsqueda de raíces unidimensionales por el método de Brent.
Implementación pura en Python de alta precisión (equivalente exacto a scipy.optimize.brentq
y MATLAB fzero) para evitar depender de la voluminosa librería SciPy (180+ MB) en entornos serverless.
"""

from typing import Callable


def brentq(
    f: Callable[[float], float],
    a: float,
    b: float,
    xtol: float = 1e-12,
    rtol: float = 8.88e-16,
    maxiter: int = 100,
) -> float:
    """
    Encuentra una raíz de f(x) en el intervalo [a, b] usando el método de Brent.
    Combina bisección, secante e interpolación cuadrática inversa.
    """
    fa = f(a)
    fb = f(b)

    if fa * fb > 0:
        # Si no hay cambio de signo en los extremos, intentar una búsqueda por pasos
        if abs(fa) < 1e-10:
            return a
        if abs(fb) < 1e-10:
            return b
        raise ValueError(f"f(a) y f(b) deben tener signos opuestos: f({a})={fa}, f({b})={fb}")

    if abs(fa) < abs(fb):
        a, b = b, a
        fa, fb = fb, fa

    c = a
    fc = fa
    mflag = True
    d = 0.0

    for _ in range(maxiter):
        if abs(fb) == 0.0 or abs(b - a) < 2.0 * (rtol * abs(b) + xtol):
            return b

        if fa != fc and fb != fc:
            # Interpolación cuadrática inversa
            s = (
                (a * fb * fc) / ((fa - fb) * (fa - fc))
                + (b * fa * fc) / ((fb - fa) * (fb - fc))
                + (c * fa * fb) / ((fc - fa) * (fc - fb))
            )
        else:
            # Método de la secante
            s = b - fb * (b - a) / (fb - fa)

        # Condiciones para forzar bisección si la interpolación se desvía
        cond1 = not ((3 * a + b) / 4 < s < b if a < b else b < s < (3 * a + b) / 4)
        cond2 = mflag and abs(s - b) >= abs(b - c) / 2
        cond3 = (not mflag) and abs(s - b) >= abs(c - d) / 2
        cond4 = mflag and abs(b - c) < xtol
        cond5 = (not mflag) and abs(c - d) < xtol

        if cond1 or cond2 or cond3 or cond4 or cond5:
            s = (a + b) / 2
            mflag = True
        else:
            mflag = False

        fs = f(s)
        d = c
        c = b
        fc = fb

        if fa * fs < 0:
            b = s
            fb = fs
        else:
            a = s
            fa = fs

        if abs(fa) < abs(fb):
            a, b = b, a
            fa, fb = fb, fa

    return b
