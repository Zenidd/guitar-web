# guitar-web

Mástil de guitarra táctil para iPhone en horizontal: pulsar, bending, vibrato, slide y rasgueo, con
varias guitarras, afinaciones, escalas y un modo aprendizaje. Web estática; se publica en
[guitar.jpypc.com](https://guitar.jpypc.com) desde `jpypc-infra` (`make guitar`).

```bash
pnpm install
pnpm dev      # http://localhost:5173 (también en la red local para probar en el iPhone)
pnpm test
pnpm build    # dist/
```

Diseño: [docs/superpowers/specs/2026-12-16-guitar-web-design.md](docs/superpowers/specs/2026-12-16-guitar-web-design.md).
