/** Cria o par de chaves dos avisos. A secreta sai para o comando seguinte; a pública aparece no ecrã. Ver docs/ligar-avisos.md. */
const { privateKey, publicKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
console.error(`Chave pública (não é segredo): ${Buffer.from(await crypto.subtle.exportKey("raw", publicKey)).toString("base64url")}`);
if (process.stdout.isTTY) { console.error("Corre este programa com o comando inteiro do guia, para a chave secreta não aparecer no ecrã."); process.exit(1); }
const { kty, crv, x, y, d } = await crypto.subtle.exportKey("jwk", privateKey);
process.stdout.write(JSON.stringify({ kty, crv, x, y, d }));
