/* USDZ for "Quick Look" on iPhone and iPad: a text USD file and its pictures in an uncompressed zip, every file on a 64-byte border.
   (three's own exporter knows no two-sided surfaces and writes longer numbers.) */
import { strToU8, zipSync } from 'three/addons/libs/fflate.module.js';

const HEAD = `#usda 1.0
(
    customLayerData = { string creator = "abit. configurator" }
    defaultPrim = "Root"
    metersPerUnit = 1
    upAxis = "Y"
)
`;
const f = (x) => String(+x.toFixed(4)), rgb = (c) => `(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`;
function tuples(a, k, d) {
  const out = new Array(a.length / k), p = 10 ** d;
  for (let i = 0, j = 0; j < a.length; i++) { let s = '('; for (let q = 0; q < k; q++) s += (q ? ',' : '') + Math.round(a[j++] * p) / p; out[i] = s + ')'; }
  return out.join(',');
}

const mesh = (o, i) => {
  const g = o.geometry, uv = g.attributes.uv && Float32Array.from(g.attributes.uv.array, (x, k) => (k % 2 ? 1 - x : x)), b = g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox);
  return `
    def Mesh "Mesh_${i}" (
        prepend apiSchemas = ["MaterialBindingAPI"]
    )
    {
        uniform bool doubleSided = ${o.material.side === 2 ? 1 : 0}
        float3[] extent = [${[b.min, b.max].map((v) => `(${f(v.x)}, ${f(v.y)}, ${f(v.z)})`).join(', ')}]
        int[] faceVertexCounts = [${new Array(g.index.count / 3).fill(3).join(',')}]
        int[] faceVertexIndices = [${g.index.array.join(',')}]
        rel material:binding = </Root/Materials/Material_${i}>
        normal3f[] normals = [${tuples(g.attributes.normal.array, 3, 3)}] (
            interpolation = "vertex"
        )
        point3f[] points = [${tuples(g.attributes.position.array, 3, 4)}]${uv ? `
        texCoord2f[] primvars:st = [${tuples(uv, 2, 4)}] (
            interpolation = "vertex"
        )` : ''}
        uniform token subdivisionScheme = "none"
    }
`;
};

const material = (m, i, picture) => {
  const at = `/Root/Materials/Material_${i}`, e = m.emissive.clone().multiplyScalar(m.emissiveIntensity);
  return `
        def Material "Material_${i}"
        {
            token outputs:surface.connect = <${at}/Surface.outputs:surface>

            def Shader "Surface"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor${picture ? `.connect = <${at}/Picture.outputs:rgb>` : ` = ${rgb(m.color)}`}
                color3f inputs:emissiveColor = ${rgb(e)}
                float inputs:roughness = ${f(m.roughness)}
                float inputs:metallic = ${f(m.metalness)}
                float inputs:opacity = ${f(m.transparent ? m.opacity : 1)}
                int inputs:useSpecularWorkflow = 0
                token outputs:surface
            }${picture ? `

            def Shader "Uv"
            {
                uniform token info:id = "UsdPrimvarReader_float2"
                string inputs:varname = "st"
                float2 outputs:result
            }

            def Shader "Picture"
            {
                uniform token info:id = "UsdUVTexture"
                asset inputs:file = @${picture}@
                float2 inputs:st.connect = <${at}/Uv.outputs:result>
                float4 inputs:scale = (${f(m.color.r)}, ${f(m.color.g)}, ${f(m.color.b)}, 1)
                token inputs:sourceColorSpace = "sRGB"
                token inputs:wrapS = "repeat"
                token inputs:wrapT = "repeat"
                float3 outputs:rgb
            }` : ''}
        }
`;
};

const breath = () => new Promise((r) => setTimeout(r));

export async function usdz(group) {
  const pictures = new Map(), files = {}, meshes = [], materials = [];
  for (const [i, o] of group.children.entries()) {
    const map = o.material.map; let name = null;
    if (map) {
      name = pictures.get(map.source); if (!name) { name = `textures/p${pictures.size}.jpg`; pictures.set(map.source, name); }
    }
    meshes.push(mesh(o, i)); materials.push(material(o.material, i, name)); await breath();
  }
  files['model.usda'] = strToU8(`${HEAD}
def Xform "Root" (
    assetInfo = { string name = "Houseboat" }
    kind = "component"
)
{
    token preliminary:anchoring:type = "plane"
    token preliminary:planeAnchoring:alignment = "horizontal"
${meshes.join('')}
    def Scope "Materials"
    {${materials.join('')}
    }
}
`);
  for (const [source, name] of pictures) {
    const img = source.data, k = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    files[name] = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
  }
  let at = 0; const zip = {};
  for (const [name, data] of Object.entries(files)) {
    at += 34 + name.length; const over = at & 63, pad = over === 4 ? 0 : (64 - over);      // 4 bytes of the extra field's own head
    zip[name] = over === 4 ? data : [data, { extra: { 12345: new Uint8Array(pad) } }];
    at = data.length;
  }
  return new Blob([zipSync(zip, { level: 0 })], { type: 'model/vnd.usdz+zip' });
}
