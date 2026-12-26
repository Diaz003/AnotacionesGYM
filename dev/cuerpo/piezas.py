"""Qué músculo hay en cada punto: lo que dice el atlas, más lo que el atlas no trae (dorsal, abdomen y lumbares
trazados a mano) y unos retoques de muslo y pecho para un cuerpo entrenado. Los bordes quedan suaves."""

import cv2
import numpy as np
from matplotlib.path import Path as Pol
from scipy.ndimage import distance_transform_edt

import malla as mh
from textura import lleno, rayos

# pieza: (grupo de músculos de la app o "", piezas del atlas)
PZ = {
    "nada": ("", ""),
    "hueso": (
        "",
        "tibia;patella;clavicle;sternum;hip-bone;scapula;radius;ulna;humerus;fibula;sacrum;linea-alba;calcaneal-tendon;occipital-bone;mandible;calcaneus;talus",
    ),
    "recto-femoral": ("cuadriceps", "rectus-femoris"),
    "vasto-lateral": ("cuadriceps", "vastus-lateralis;vastus-intermedius"),
    "vasto-medial": ("cuadriceps", "vastus-medialis"),
    "biceps-femoral": ("isquios", "long-head-of-biceps-femoris;short-head-of-biceps-femoris"),
    "semitendinoso": ("isquios", "semitendinosus"),
    "semimembranoso": ("isquios", "semimembranosus"),
    "gluteo-mayor": ("gluteos", "gluteus-maximus"),
    "gluteo-medio": ("gluteoMedio", "gluteus-medius;gluteus-minimus"),
    "tensor": ("gluteoMedio", "tensor-fasciae-latae"),
    "aductor-largo": ("aductores", "adductor-longus;adductor-brevis"),
    "aductor-mayor": ("aductores", "adductor-magnus"),
    "gracil": ("aductores", "gracilis"),
    "pectineo": ("aductores", "pectineus"),
    "sartorio": ("", "sartorius"),
    "psoas": ("", "iliacus;psoas-major"),
    "gemelo-externo": ("gemelos", "lateral-head-of-gastrocnemius"),
    "gemelo-interno": ("gemelos", "medial-head-of-gastrocnemius"),
    "soleo": ("gemelos", "soleus;plantaris;popliteus"),
    "tibial": ("", "tibialis-anterior"),
    "extensor-pie": ("", "extensor-digitorum-longus;extensor-hallucis-longus;fibularis-tertius"),
    "peroneos": ("", "fibularis-longus;fibularis-brevis"),
    "pecho-alto": ("pecho", "clavicular-part-of-pectoralis-major"),
    "pecho": ("pecho", "sternocostal-part-of-pectoralis-major;abdominal-part-of-pectoralis-major;pectoralis-minor"),
    "hombro-delante": ("hombros", "clavicular-part-of-deltoid"),
    "hombro-lado": ("hombros", "acromial-part-of-deltoid"),
    "hombro-detras": ("hombros", "spinal-part-of-deltoid"),
    "triceps-largo": ("triceps", "long-head-of-triceps-brachii"),
    "triceps-lateral": ("triceps", "lateral-head-of-triceps-brachii"),
    "triceps-medial": ("triceps", "medial-head-of-triceps-brachii"),
    "biceps-largo": ("biceps", "long-head-of-biceps-brachii"),
    "biceps-corto": ("biceps", "short-head-of-biceps-brachii;coracobrachialis"),
    "braquial": ("biceps", "brachialis"),
    "braquiorradial": ("antebrazos", "brachioradialis"),
    "ext-radial": ("antebrazos", "extensor-carpi-radialis-longus"),
    "ext-radial-corto": ("antebrazos", "extensor-carpi-radialis-brevis"),
    "ext-dedos": ("antebrazos", "extensor-digitorum;extensor-digiti-minimi"),
    "ext-cubital": ("antebrazos", "extensor-carpi-ulnaris;anconeus"),
    "flex-cubital": ("antebrazos", "humeral-head-of-flexor-carpi-ulnaris;ulnar-head-of-flexor-carpi-ulnaris"),
    "flex-radial": ("antebrazos", "flexor-carpi-radialis"),
    "palmar": ("antebrazos", "palmaris-longus"),
    "flex-dedos": ("antebrazos", "flexor-digitorum-superficialis"),
    "pronador": ("antebrazos", "humeral-head-of-pronator-teres"),
    "pulgar": ("antebrazos", "abductor-pollicis-longus;extensor-pollicis-brevis"),
    "trapecio-alto": ("trapecio", "descending-part-of-trapezius"),
    "trapecio-medio": ("trapecio", "transverse-part-of-trapezius"),
    "trapecio-bajo": ("espaldaMedia", "ascending-part-of-trapezius;rhomboid-major;rhomboid-minor"),
    "infraespinoso": ("espaldaMedia", "infraspinatus-muscle;supraspinatus"),
    "redondo-menor": ("espaldaMedia", "teres-minor"),
    "redondo-mayor": ("dorsales", "teres-major;subscapularis"),
    "dorsal": ("dorsales", ""),
    "lumbar": (
        "lumbares",
        "iliocostalis-lumborum;iliocostalis-thoracis;longissimus-thoracis;longissimus-cervicis;serratus-posterior-inferior",
    ),
    "abdomen-1": ("abdomen", ""),
    "abdomen-2": ("abdomen", ""),
    "abdomen-3": ("abdomen", ""),
    "abdomen-4": ("abdomen", ""),
    "oblicuo": ("abdomen", "external-oblique"),
    "serrato": ("", "serratus-anterior"),
    "ecm": ("", "sternocleidomastoid"),
    "cuello": (
        "",
        "splenius-capitis;levator-scapulae;scalenus-anterior;scalenus-medius;scalenus-posterior;omohyoid;sternohyoid;sternothyroid",
    ),
}
NOM = list(PZ)
IP = {k: i for i, k in enumerate(NOM)}
GR = [
    "cuadriceps",
    "isquios",
    "gluteos",
    "gluteoMedio",
    "aductores",
    "gemelos",
    "pecho",
    "hombros",
    "triceps",
    "biceps",
    "antebrazos",
    "dorsales",
    "espaldaMedia",
    "lumbares",
    "trapecio",
    "abdomen",
]


def ZE(y):
    """Centro del tronco (profundidad) a cada altura."""
    return np.interp(y, [70, 80, 90, 105, 120, 130], [-1, -1.5, 0, 0, -2, -4])


# línea semilunar (x según la altura) y cortes del recto del abdomen (altura, inclinación)
SEMI = ([70, 76, 78, 81, 85, 90, 95, 100, 105, 112], [1.6, 2.3, 3.2, 4.5, 5.8, 6.7, 7.2, 7.4, 7.3, 7.0])
CORTES = [(90.2, 0.02), (95.4, 0.07), (100.6, 0.13)]
# contornos trazados: (ángulo alrededor del tronco o del muslo, altura)
DORSAL = [
    (180, 99.5),
    (168, 98.6),
    (156, 95.6),
    (144, 92),
    (133, 88.6),
    (126, 87.4),
    (104, 87.4),
    (98, 89.5),
    (92, 93.5),
    (88.5, 98),
    (86.5, 103),
    (85.5, 108),
    (85, 117),
    (96, 114),
    (99, 111.9),
    (108, 109.3),
    (117, 106.7),
    (125, 107.9),
    (134, 109.6),
    (142, 109.6),
    (180, 109),
]
RECTO = [
    (-70, -0.08),
    (34, -0.08),
    (47, 0.08),
    (49, 0.2),
    (46, 0.3),
    (42, 0.4),
    (37, 0.5),
    (32, 0.6),
    (26, 0.7),
    (19, 0.78),
    (9, 0.845),
    (0, 0.845),
    (-70, 0.845),
]
TENDON = [(9, 0.845), (22, 0.90), (36, 0.975), (-24, 0.975), (-13, 0.915), (0, 0.845)]
TFL = [(34, -0.4), (64, -0.4), (73, -0.05), (72, 0.06), (66, 0.15), (58, 0.215), (52, 0.2), (47, 0.10), (38, 0)]
GMEDIO = [(60, -0.4), (72, -0.05), (71, 0.07), (80, 0.105), (92, 0.125), (104, 0.10), (130, 0.06), (130, -0.4)]


def cilindro(P, a, b):
    """Muslo desenrollado: ángulo (0 delante, + hacia fuera) y altura (0 cadera, 1 rodilla)."""
    ax = b - a
    l = np.linalg.norm(ax)
    ax = ax / l
    Pm = P * np.where(P[:, :1] < 0, [-1, 1, 1], [1, 1, 1])
    fr = np.array([0, 0, 1.0]) - ax * ax[2]
    fr /= np.linalg.norm(fr)
    la = np.cross(ax, fr)
    la = la * np.sign(la[0])
    d = Pm - a
    t = d @ ax / l
    return np.degrees(np.arctan2(d @ la, d @ fr)), t


def etiquetas(r):
    """Número de pieza de cada punto, los puntos que no llevan músculo (cara, manos y pies) y medidas para el relieve."""
    lab, h, nom = rayos(r)
    de = {a: i for i, (_, l) in enumerate(PZ.values()) for a in l.split(";") if a}
    m = np.array([0 if k == "femur" else de.get(k, 1) for k in nom] + [0])
    L = m[lab].astype(np.int32)
    P = r["P"]
    x, y = P[:, 0], P[:, 1]
    th = np.degrees(np.arctan2(x, P[:, 2] - ZE(y)))
    tr = r["w_brazo"] < 0.6
    es = lambda *k: np.isin(L, [IP[a] for a in k])
    # espalda: dorsal y lumbares
    d = (
        Pol(DORSAL).contains_points(np.c_[th, y])
        & tr
        & (y > 80)
        & ~es("trapecio-bajo", "trapecio-medio", "hombro-detras", "infraespinoso", "redondo-menor")
    )
    L[d] = IP["dorsal"]
    z = tr & (y > 78.5) & (y < 101) & (th > 118) & es("lumbar", "nada", "hueso", "oblicuo")
    L[z] = IP["lumbar"]
    L[tr & (th > 100) & (y > 100) & es("lumbar")] = IP["dorsal"]
    L[
        (z | (es("trapecio-bajo") & (y < 100)))
        & (x < np.interp(y, [80, 90, 98, 101], [0.5, 0.42, 0.3, 0.1]))
        & (th > 150)
    ] = 1
    # abdomen: recto en cuatro tramos y, por el centro, la línea alba
    fr = (th < 60) & tr & (r["w_pierna"] < 0.75) & (y > 74.6) & (y < 107)
    sx = np.interp(y, *SEMI)
    ab = fr & (x < sx) & (es("oblicuo", "nada") | (es("hueso") & (y < 104.5)))
    c = [a + b * x for a, b in CORTES]
    L[ab] = IP["abdomen-4"]
    L[ab & (y > c[0])] = IP["abdomen-3"]
    L[ab & (y > c[1])] = IP["abdomen-2"]
    L[ab & (y > c[2])] = IP["abdomen-1"]
    L[ab & (x < np.interp(y, [76, 88, 91, 105], [0.10, 0.16, 0.34, 0.42]))] = 1

    # muslo: recto femoral, vastos, tendón de la rodilla, tensor y glúteo medio
    def H(b):
        return mh.hd[mh.ix[b + ".L"]]

    f, t = cilindro(P, H("upperleg01"), H("lowerleg01"))
    pq = (r["w_pierna"] > 0.3) & (np.abs(f) < 130)
    q = pq & es("recto-femoral", "vasto-lateral") & (t < 1)
    L[q] = IP["vasto-lateral"]
    L[q & Pol(RECTO).contains_points(np.c_[f, t])] = IP["recto-femoral"]
    L[pq & es("recto-femoral", "vasto-lateral", "vasto-medial") & Pol(TENDON).contains_points(np.c_[f, t])] = 1
    L[pq & (t > 0.965) & (t < 1.3) & es("recto-femoral", "vasto-lateral", "vasto-medial")] = 1
    ft = np.c_[f, t]
    ar = (
        es("recto-femoral", "vasto-lateral", "tensor", "gluteo-medio") & (r["w_pierna"] > 0.12) & (f > 30) & (t < 0.3)
    )
    L[ar & (t > 0)] = IP["vasto-lateral"]
    L[ar & Pol(RECTO).contains_points(ft)] = IP["recto-femoral"]
    L[ar & Pol(GMEDIO).contains_points(ft)] = IP["gluteo-medio"]
    L[ar & Pol(TFL).contains_points(ft)] = IP["tensor"]
    # pecho: hasta el esternón y dividido en parte alta y baja
    es2 = (
        tr
        & (th < 40)
        & es("hueso")
        & (y > 103.5)
        & (y < 121.5)
        & (x > np.interp(y, [103.5, 106, 109, 117, 120, 121.5], [1.3, 0.62, 0.42, 0.42, 0.8, 1.6]))
    )
    L[es2 & (y < 118.8)] = IP["pecho"]
    L[es2 & (y >= 118.8)] = IP["pecho-alto"]
    L[es("pecho", "pecho-alto") & (th < 40) & (y < 120) & (y > 104) & (x < 0.36)] = 1
    # (el haz clavicular del atlas es muy fino: aquí va en abanico hasta la axila, como en alguien que entrena)
    alto = np.interp(x, [1, 4, 7, 10, 13, 16, 19], [118, 116.4, 115, 113.8, 113.2, 113.2, 114.3])
    L[es("pecho") & (y > alto)] = IP["pecho-alto"]
    fuera = (r["w_cab"] > 0.97) | (r["w_mano"] > 0.5) | (r["w_pie"] > 0.5)
    L[(y > 131.6) & es("trapecio-alto")] = IP["cuello"]
    return L, fuera, dict(th=th, f=f, t=t, h=h)


def suaviza(r, L, fuera, sig=(4, 6)):
    """Quita motas sueltas, rellena huecos y deja los bordes redondeados."""
    A = lleno(r, L)
    m2 = r["m"] | r["g"]
    e2 = lleno(r, r["esc"] ** 2)
    mal = np.zeros(A.shape, bool)
    ff = lleno(r, fuera)
    for i in range(len(NOM)):  # motas sueltas fuera; hueso y huecos pequeños también
        n, c, s, _ = cv2.connectedComponentsWithStats(((A == i) & m2).astype(np.uint8), connectivity=4)
        ar = np.bincount(c.ravel(), weights=e2.ravel(), minlength=n)
        ar[0] = 1e9
        mal |= (ar < (9 if i == 1 else max(3.2, 0.4 * ar[1:].max() if n > 1 else 0)))[c] & (A == i)
    mal |= (A == 0) & m2
    mal &= ~ff
    _, (iy, ix) = distance_transform_edt(mal | ~m2 | (ff & (A == 0)), return_indices=True)
    A = np.where(mal, A[iy, ix], A)
    for s in sig:
        mej = np.full(A.shape, -1.0, np.float32)
        B = np.zeros_like(A)
        for i in np.unique(A[m2]):
            g = cv2.GaussianBlur(((A == i) & m2).astype(np.float32), (0, 0), s)
            q = g > mej
            mej[q] = g[q]
            B[q] = i
        A = lleno(r, B[r["m"]])
    return A[r["m"]]
