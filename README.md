# Alegre PDV - Buffet por Kilo

Aplicacao inicial em React + Vite para operacao de restaurante buffet por kilo.

## Modulos ja criados

- Terminal principal de Caixa com perfil de usuario: Atendente, Gerente e Admin.
- Painel com atalhos operacionais do caixa (venda, comandas, fechamento etc.).
- Janela de Balancas A/B com base para 2 leitores por balanca:
  - Leitor 1: Comanda
  - Leitor 2: Produto
- Historico local das ultimas leituras por balanca.

## Rodar o projeto

1. Instalar dependencias:

	npm install

2. Executar frontend + API local:

	npm run dev:full

3. Executar apenas frontend:

	npm run dev

4. Executar apenas API local:

	npm run server

5. Gerar build de producao:

	npm run build

6. Validar regras de codigo:

	npm run lint

## Estrutura principal

- src/App.jsx: fluxo da interface (Caixa e Balancas).
- src/App.css: layout e componentes visuais.
- src/index.css: tema global e tipografia.

## Proximos passos sugeridos

- Integrar autenticao real com niveis de permissao por perfil.
- Conectar leitura de codigo de barras por dispositivo USB/HID.
- Criar modulo de balanca em rota/app separado para operacao dedicada.
- Integrar API de comandas, produtos, estoque e financeiro.

## Persistencia e Comandas

- Persistencia real via API local com SQLite em `server/data/pdv.sqlite` e API em `server/index.js` (`GET/PUT /api/state`).
- Dados salvos: produtos, comandas, pedidos por comanda e fechamento da venda.
- Comandas cadastradas automaticamente de 01 a 200.

## Caixa e Venda

- Ao informar a comanda no Caixa, os itens lancados nas balancas aparecem em `Efetuar Venda`.
- O Caixa permite:
	- excluir item da comanda
	- estornar item mantendo historico
	- selecionar forma de pagamento
	- calcular troco para pagamento em dinheiro
	- finalizar a venda e fechar a comanda
	- consultar vendas fechadas por periodo, forma de pagamento e comanda na aba `Comandas`

## Etiquetas de Codigo de Barras

- Na aba `Comandas` no Caixa:
	- `Gerar Etiquetas 01-200`
	- `Imprimir Etiquetas`
- O sistema gera etiquetas com barcode CODE128 para uso fisico nas comandas.
