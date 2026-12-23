# Changelog

## [0.2.5](https://github.com/DexterHill0/aduce/compare/server@v0.2.4...server@v0.2.5) (2026-12-23)


### Bug Fixes

* **project:** add internal export for sibling packages ([1d9ed58](https://github.com/DexterHill0/aduce/commit/1d9ed58910e4c63310d1ea6e306d94a2a8ac46b7))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @aduce/aduce bumped from link:../aduce to 0.4.2
  * peerDependencies
    * @aduce/aduce bumped from ^0.4.1 to ^0.4.2

## [0.2.4](https://github.com/DexterHill0/aduce/compare/server@v0.2.3...server@v0.2.4) (2026-12-21)


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @aduce/aduce bumped from link:../aduce to 0.4.1
  * peerDependencies
    * @aduce/aduce bumped from ^0.4.0 to ^0.4.1

## [0.2.3](https://github.com/DexterHill0/aduce/compare/server@v0.2.2...server@v0.2.3) (2026-12-21)


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @aduce/aduce bumped from link:../aduce to 0.4.0
  * peerDependencies
    * @aduce/aduce bumped from ^0.3.1 to ^0.4.0

## [0.2.2](https://github.com/DexterHill0/aduce/compare/server@v0.2.1...server@v0.2.2) (2026-12-20)


### Bug Fixes

* **server:** print duration to two decimal places ([3b1ec40](https://github.com/DexterHill0/aduce/commit/3b1ec40adf682f183e5ff4762d050d5d17fbddd9))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @aduce/aduce bumped from link:../aduce to 0.3.1
  * peerDependencies
    * @aduce/aduce bumped from ^0.3.0 to ^0.3.1

## [0.2.1](https://github.com/DexterHill0/aduce/compare/server@v0.2.0...server@v0.2.1) (2026-12-20)


### Bug Fixes

* **fetch|server:** add default to plugin argument ([fa5ae76](https://github.com/DexterHill0/aduce/commit/fa5ae76185720e8b29b75f6669fc45e329dbc381))
* **fetch:** make typescript show compile error messages ([a3b322c](https://github.com/DexterHill0/aduce/commit/a3b322cc36b50dc1791ec92321d8d8329c513008))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @aduce/aduce bumped from link:../aduce to 0.3.0
  * peerDependencies
    * @aduce/aduce bumped from ^0.2.0 to ^0.3.0

## [0.2.0](https://github.com/DexterHill0/aduce/compare/server@v0.1.0...server@v0.2.0) (2026-12-16)


### Features

* **fetch|server:** improve error responses and route handler accept behaviour ([96fd24c](https://github.com/DexterHill0/aduce/commit/96fd24cf6fab74258975b6f577b5d056aecd441f))
* **fetch|server:** stricter header guards ([5df2d53](https://github.com/DexterHill0/aduce/commit/5df2d53bcda89fe60a1d7482d33ea2c9c0239793))
* **fetch:** improve error responses in route handlers ([b223118](https://github.com/DexterHill0/aduce/commit/b223118a3a0deecd5ae60d50b327b8bd26dc1002))
* **project:** add browser-side request id creation ([5326783](https://github.com/DexterHill0/aduce/commit/53267838bb9f077f3d86790edd1ad69ca4717bc4))
* **project:** add unit tests and type tests ([8706114](https://github.com/DexterHill0/aduce/commit/87061142244bb1d590c963c75a9c450e0fc576c7))
* **project:** release please and github release workflow configuration ([2ec0cc2](https://github.com/DexterHill0/aduce/commit/2ec0cc2f8bf1486fd57887b76e4ae3e53d03f90a))
* **project:** switch from prettier & eslint to biome ([d4377bf](https://github.com/DexterHill0/aduce/commit/d4377bfd4da9ba05507c003785245fd515a8e07c))
* **project:** switch to typescript 7 ([539852a](https://github.com/DexterHill0/aduce/commit/539852add4d52c43f670784f867ee27e327684ee))
* **server:** keep request id the same for each stage of a request ([f991561](https://github.com/DexterHill0/aduce/commit/f9915614ac610e9163bd77c61f5423184a609457))
* **server:** route handler implementation & nextjs support ([7a382db](https://github.com/DexterHill0/aduce/commit/7a382dbb288dd53de48b7ccb9678f7f4c1f74877))


### Bug Fixes

* **fetch:** body schema incorrectly validating body twice ([5017f9a](https://github.com/DexterHill0/aduce/commit/5017f9a1cbc1009bf8d768ff4a8f10e2e03d5077))
* **fetch:** empty POST body issue ([cf6384c](https://github.com/DexterHill0/aduce/commit/cf6384cbe19f86a40b4b150c9b2f979f8aee2324))
* **fetch:** make AduceError generic over status code, inferred from response ([a97eaaa](https://github.com/DexterHill0/aduce/commit/a97eaaa8e9d97c07a1c1fe305b1bff38faf316bf))
* **fetch:** make schemas key optional ([98cbea5](https://github.com/DexterHill0/aduce/commit/98cbea56bc5a8d06e8213026df69003083b483d3))
* **fetch:** optional response schema & fix drift between fetch and routes ([3c38084](https://github.com/DexterHill0/aduce/commit/3c38084e80c67d7609fc5ab645e95ed85feaad1c))
* **server:** compile error symbol declaration issue ([f9046ff](https://github.com/DexterHill0/aduce/commit/f9046ff7ebb1614bdf9a9479cc0431aa00975e28))
* **server:** error on empty path params in nextjs handler ([a6901a9](https://github.com/DexterHill0/aduce/commit/a6901a935f005dbf03d1ab6684740edd7a3c0b1d))
* **server:** handle AduceError failure in route handler ([34b96a8](https://github.com/DexterHill0/aduce/commit/34b96a8c5e6c0004f2de3b8210f7dd8f63ed9126))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @aduce/aduce bumped from link:../aduce to 0.2.0
  * peerDependencies
    * @aduce/aduce bumped from ^0.1.0 to ^0.2.0
