import pathlib,re
ROOT=pathlib.Path(__file__).resolve().parents[1]
IDX=(ROOT/"index.html").read_text()
def test_no_brand_typo():
    for p in ROOT.rglob("*"):
        if p.is_file() and p.suffix in {".html",".js",".py"} and ".github" not in p.parts:
            assert not re.search(r"OMHOME\.ITHOME\.IT",p.read_text(errors="ignore"),re.I),p
def test_floorplan_overlay():
    a=(ROOT/"om-app.js").read_text(); assert "OM_FLOORPLAN_OVERLAY" in a and "data-floorplan-src" in a
def test_social_officiali():
    assert "instagram.com/omhome.italia" in IDX and "tiktok.com/@omhome.italia" in IDX and "61588499578435" in IDX
def test_seo_internazionale():
    for x in ["canonical","hreflang=\"en\"","hreflang=\"fr\"","hreflang=\"de\"","hreflang=\"es\"","x-default","og:locale","twitter:card"]: assert x in IDX,x
