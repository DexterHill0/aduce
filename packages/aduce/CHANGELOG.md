# Changelog

## [0.4.2](https://github.com/DexterHill0/aduce/compare/aduce@v0.4.1...aduce@v0.4.2) (2026-12-23)


### Bug Fixes

* **fetch:** prevent compile errors from being assigned ([5075e39](https://github.com/DexterHill0/aduce/commit/5075e391b4e64b43a94339db3a5e5afbbc1f5572))
* **fetch:** primitive intersections incorrectly rejected from codecs ([5888927](https://github.com/DexterHill0/aduce/commit/5888927746900ca093b975509653113d56759b33))
* **project:** add internal export for sibling packages ([1d9ed58](https://github.com/DexterHill0/aduce/commit/1d9ed58910e4c63310d1ea6e306d94a2a8ac46b7))

## [0.4.1](https://github.com/DexterHill0/aduce/compare/aduce@v0.4.0...aduce@v0.4.1) (2026-12-21)


### Bug Fixes

* **fetch:** remove symbol from compile error ([819f9f7](https://github.com/DexterHill0/aduce/commit/819f9f7ef58ef023a943257c2cf608c1e669b5fb))

## [0.4.0](https://github.com/DexterHill0/aduce/compare/aduce@v0.3.1...aduce@v0.4.0) (2026-12-21)


### Features

* **fetch:** allow per-route call selection of `produces` ([d550769](https://github.com/DexterHill0/aduce/commit/d5507695641553c3f397425178591d2aacfbff57))


### Bug Fixes

* **fetch:** make request and response non-enumerable on AduceError ([abf5c48](https://github.com/DexterHill0/aduce/commit/abf5c487192705b4c53657f784537369c2c94fc9))

## [0.3.1](https://github.com/DexterHill0/aduce/compare/aduce@v0.3.0...aduce@v0.3.1) (2026-12-20)


### Bug Fixes

* **fetch:** schema codec input issue on self-referential types ([754d9a9](https://github.com/DexterHill0/aduce/commit/754d9a9fc52426f7f53dd41611d2987eabce1bdf))

## [0.3.0](https://github.com/DexterHill0/aduce/compare/aduce@v0.2.0...aduce@v0.3.0) (2026-12-20)


### Features

* **fetch|logger-pino:** add labels to request to help identify call location ([b1fb199](https://github.com/DexterHill0/aduce/commit/b1fb199c4541327c90e8abea5e2118d697109df1))


### Bug Fixes

* **fetch|server:** add default to plugin argument ([fa5ae76](https://github.com/DexterHill0/aduce/commit/fa5ae76185720e8b29b75f6669fc45e329dbc381))
* **fetch:** make typescript show compile error messages ([a3b322c](https://github.com/DexterHill0/aduce/commit/a3b322cc36b50dc1791ec92321d8d8329c513008))

## [0.2.0](https://github.com/DexterHill0/aduce/compare/aduce@v0.1.0...aduce@v0.2.0) (2026-12-16)


### Features

* **fetch|server:** improve error responses and route handler accept behaviour ([96fd24c](https://github.com/DexterHill0/aduce/commit/96fd24cf6fab74258975b6f577b5d056aecd441f))
* **fetch|server:** stricter header guards ([5df2d53](https://github.com/DexterHill0/aduce/commit/5df2d53bcda89fe60a1d7482d33ea2c9c0239793))
* **fetch:** allow a catch-all path param ([3c2a661](https://github.com/DexterHill0/aduce/commit/3c2a661cff865eba1f16270e9b2d9715ce3dc6cf))
* **fetch:** allow capturing specific error status codes instead of all or nothing ([e17a66d](https://github.com/DexterHill0/aduce/commit/e17a66d311ce7aa64aa99e2269056ca343f13e09))
* **fetch:** allow query serializer to take `URLSearchParams` ([04ad2f9](https://github.com/DexterHill0/aduce/commit/04ad2f9203b929fdc2b41f67187dd9b7aa4c5101))
* **fetch:** improve error responses in route handlers ([b223118](https://github.com/DexterHill0/aduce/commit/b223118a3a0deecd5ae60d50b327b8bd26dc1002))
* **fetch:** route and client system ([c630aab](https://github.com/DexterHill0/aduce/commit/c630aab4c31769532aa7ffd63e018e26451132a2))
* **fetch:** split error types by failure site ([8356611](https://github.com/DexterHill0/aduce/commit/835661116084215eadbf58d9939efcc14365f3b4))
* **plugins:** add basic timeout plugin ([7ca9f16](https://github.com/DexterHill0/aduce/commit/7ca9f16264adbffbd963944cddd445437cdb51a4))
* **project:** add browser-side request id creation ([5326783](https://github.com/DexterHill0/aduce/commit/53267838bb9f077f3d86790edd1ad69ca4717bc4))
* **project:** add react-query support ([0222bad](https://github.com/DexterHill0/aduce/commit/0222bad6551c5e1f7a075d96200d91eec8705223))
* **project:** add unit tests and type tests ([8706114](https://github.com/DexterHill0/aduce/commit/87061142244bb1d590c963c75a9c450e0fc576c7))
* **project:** initial implementation of standalone fetch function ([0eb4b6b](https://github.com/DexterHill0/aduce/commit/0eb4b6b0ab4a426fad99b22984cf99dfab74fe9e))
* **project:** release please and github release workflow configuration ([2ec0cc2](https://github.com/DexterHill0/aduce/commit/2ec0cc2f8bf1486fd57887b76e4ae3e53d03f90a))
* **project:** switch from prettier & eslint to biome ([d4377bf](https://github.com/DexterHill0/aduce/commit/d4377bfd4da9ba05507c003785245fd515a8e07c))
* **project:** switch to typescript 7 ([539852a](https://github.com/DexterHill0/aduce/commit/539852add4d52c43f670784f867ee27e327684ee))


### Bug Fixes

* **codecs:** enforce widening error on return type ([65747e4](https://github.com/DexterHill0/aduce/commit/65747e435740d0cb781991a757083c40aa6f4214))
* **fetch:** allow undefined keys in JsonValue ([21c3691](https://github.com/DexterHill0/aduce/commit/21c3691b4995cb808d27d28be06f7654f06fbf6c))
* **fetch:** body schema incorrectly validating body twice ([5017f9a](https://github.com/DexterHill0/aduce/commit/5017f9a1cbc1009bf8d768ff4a8f10e2e03d5077))
* **fetch:** don't decode/validate a body on a 3XX response ([3ebc42b](https://github.com/DexterHill0/aduce/commit/3ebc42b34c969a347a6cf806dbcb4997496aa147))
* **fetch:** ExactMimes resolving to never ([5cee397](https://github.com/DexterHill0/aduce/commit/5cee39704241650ec34ec8e42dbaf9effa299f24))
* **fetch:** export brand symbol to prevent errors in consumer code ([d5a31cd](https://github.com/DexterHill0/aduce/commit/d5a31cdfb87498453eb25372e740476e5687e7be))
* **fetch:** fix relative URL resolution in routes ([9a1e60b](https://github.com/DexterHill0/aduce/commit/9a1e60b42a7b565b25f939857a0b747b097429ab))
* **fetch:** make AduceError generic over status code, inferred from response ([a97eaaa](https://github.com/DexterHill0/aduce/commit/a97eaaa8e9d97c07a1c1fe305b1bff38faf316bf))
* **fetch:** make codec source be request and response ([928869a](https://github.com/DexterHill0/aduce/commit/928869a82c54358da7931f5d190420b4f495f76f))
* **fetch:** make default method a get ([06bd6ae](https://github.com/DexterHill0/aduce/commit/06bd6ae09bdbf2eae71b33c0368dbf086aebddb8))
* **fetch:** make schemas key optional ([98cbea5](https://github.com/DexterHill0/aduce/commit/98cbea56bc5a8d06e8213026df69003083b483d3))
* **fetch:** make schemas non-option so response schema is required ([7bec2c4](https://github.com/DexterHill0/aduce/commit/7bec2c4dbd8d3fc6eae34818651117177aebbc57))
* **fetch:** merge headers with `Headers` class ([0bf744b](https://github.com/DexterHill0/aduce/commit/0bf744bbdca551dbd0dd1c755ae4e91b4ac9a00e))
* **fetch:** optional response schema & fix drift between fetch and routes ([3c38084](https://github.com/DexterHill0/aduce/commit/3c38084e80c67d7609fc5ab645e95ed85feaad1c))
* **fetch:** prevent body in GET and HEAD requests ([2a3cb60](https://github.com/DexterHill0/aduce/commit/2a3cb607eaec202ce20a0ed2213a49e879175d0b))
* **fetch:** request id test failures ([29754a6](https://github.com/DexterHill0/aduce/commit/29754a6756fc0e8eae479b31fffcf0c96279ef69))
* **project:** correct entry points for require vs import ([b9091e6](https://github.com/DexterHill0/aduce/commit/b9091e6ed38301220b695d706d637c919db657c9))
