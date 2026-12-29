"""Assemble both classic HDF5 workers from the same inline, offline runtime."""

import hashlib

_RUNTIME_SHA256 = "b46c921ef1b69639afebf290a18707ef3d0cf9af6d3b8542c44bafae4200f4b3"
_RUNTIME_TAG = '<script id="gw-h5-runtime">'
_PARSERS = (("gw-hdf5-worker15", "workerSource"), ("gw-healpix-worker16", "source"))


def _replace_one(text, before, after):
    if text.count(before) != 1:
        raise ValueError(f"Expected one worker anchor {before[:55]!r}")
    return text.replace(before, after, 1)


def apply(html):
    """Keep main-thread fallback. Join the original worker bytes only on demand."""
    already = _RUNTIME_TAG in html
    tag = _RUNTIME_TAG if already else "<script>"
    start = html.index(tag + "var h5wasm = (() => {") + len(tag)
    runtime = html[start:html.index("</script>", start)]
    if hashlib.sha256(runtime.encode()).hexdigest() != _RUNTIME_SHA256:
        raise ValueError("Unexpected h5wasm runtime. Review its new hash and both worker parsers.")
    if html.count(runtime) != (1 if already else 3):
        raise ValueError("Unexpected number of h5wasm copies")
    if already:
        return html

    html = html[:start-len(tag)] + _RUNTIME_TAG + html[start:]
    for element_id, method in _PARSERS:
        marker = f'<script id="{element_id}" type="text/plain">'
        html = _replace_one(html, marker + runtime, marker)
        # Availability probes only check DOM nodes. Reading the 5 MB runtime
        # and creating a Blob is deferred until the user opens a local file.
        html = _replace_one(
            html,
            f"return root.document?.getElementById('{element_id}')?.textContent||''",
            "const doc=root.document,engine=doc?.getElementById('gw-h5-runtime'),"
            f"parser=doc?.getElementById('{element_id}');"
            "return engine&&parser?[engine,parser]:null",
        )
        html = _replace_one(html, f"new Blob([{method}()],",
                            f"new Blob({method}().map(node=>node.textContent),")
    return html
