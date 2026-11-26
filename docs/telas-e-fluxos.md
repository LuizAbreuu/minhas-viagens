# Telas e fluxos — App de Viagens

| Campo | Valor |
|---|---|
| Versão | 0.1 (rascunho de UX) |
| Data | 19/11/2026 |
| Base | PRD v0.2 (18/11/2026) |
| Versão visual | https://claude.ai/artifact/4jfmF1j3tyupJdewLreQQT (privada) |

Legenda de fases (roadmap do PRD): **F1** MVP · **F2** Social · **F3** Histórico · **F4** Extras

---

## 1. Mapa de telas

No MVP o app tem **três abas**: Início, Viagens e Perfil. A aba **Amigos** entra na fase 2.
Ações rápidas (novo gasto, novo trecho, nova hospedagem, convidar) abrem como **folha deslizante** (*bottom sheet*) sobre a tela atual.

```mermaid
flowchart LR
  subgraph Entrada["Entrada (antes das abas)"]
    BV[Boas-vindas F1] --> LG[Entrar ou criar conta F1] --> CP[Completar perfil F1]
  end
  CP --> INI

  subgraph Abas
    INI[Início F1]
    VIA[Viagens F1]
    AMI[Amigos F2]
    PER[Perfil F1]
  end

  INI --> DET
  VIA --> NV[Nova viagem F1<br/>destino → datas → nome] --> DET
  VIA --> DET[Detalhe da viagem F1]

  DET --> ROT[Roteiro F1]
  DET --> GAS[Gastos F1]
  DET --> DIC[Dicas dos amigos F2]
  DET --> SOB[Sobre F1]

  ROT -.folha.-> TR[Novo trecho F1]
  ROT -.folha.-> HO[Nova hospedagem F1]
  GAS -.folha.-> NG[Novo gasto F1]
  INI -.folha.-> NG
  DIC --> DD[Detalhe da dica F2]
  SOB -.folha.-> CV[Convidar participante F1]
  SOB --> CG[Compartilhar gastos com amigos F3]
  SOB --> CR[Card de resumo F3]

  AMI --> AP[Amigos e pedidos F2]
  AMI --> AA[Adicionar amigo F2]
  AMI --> PA[Perfil do amigo F2]
  AMI --> MD[Minhas dicas F2] --> ND[Nova dica F2]

  PER --> EP[Editar perfil F1]
  PER --> NO[Notificações F1]
  PER --> DS[Meus destinos F3] --> HP[Destino: histórico de preços F3]
  PER --> DA[Meus dados / LGPD F1]
```

### Detalhe por aba

**Entrada (antes das abas)**
- Boas-vindas — F1: três telas curtas (agenda, gastos, dicas)
- Entrar ou criar conta — F1: e-mail, Google ou Apple
- Completar perfil — F1: nome, foto, cidade de origem
- Permitir notificações — F1: pedir depois da primeira viagem criada

**Início**
- Início — F1: contagem regressiva da próxima viagem e próximos compromissos
  - Modo "em viagem" — F1: hotel, próximo trecho e botão + Gasto
  - Aviso "3 amigos têm dicas para X" — F2
  - Cartão "Como foi?" pós-viagem — F2

**Viagens**
- Lista: Próximas, Em andamento, Passadas (arquivadas no fim) — F1
- Nova viagem em 3 passos: destino, datas, nome — F1
- Detalhe da viagem — F1
  - Roteiro (linha do tempo) — F1 → folhas Novo trecho e Nova hospedagem
  - Gastos (resumo + lista) — F1 → folha Novo gasto
  - Dicas dos amigos — F2 → Detalhe da dica
  - Sobre: participantes, observações, editar, arquivar, excluir — F1
    - Convidar participante — F1
    - Compartilhar gastos com amigos — F3
    - Card de resumo — F3
    - Checklist e anexos — F4

**Amigos (F2)**
- Amigos e pedidos pendentes
- Adicionar amigo (nome, e-mail, link ou código)
- Perfil do amigo (dicas; na F3, viagens com gastos compartilhados)
- Minhas dicas → Nova dica

**Perfil**
- Editar perfil — F1
- Notificações (liga/desliga por tipo) — F1
- Meus destinos → Destino: histórico de preços — F3
- Mapa de visitados — F4
- Meus dados: exportar e excluir conta (LGPD) — F1

**Componentes compartilhados (F1)**
- Busca de cidade (com cache na tabela `cidades`)
- Busca de aeroporto ou rodoviária (GRU, CNF)
- Calendário de intervalo de datas
- Seletor de moeda com cotação
- Seletor de participantes

---

## 2. Fluxos principais

### A. Criar uma viagem com voo e hotel — F1

Meta: **menos de 2 minutos** do toque inicial até o roteiro pronto.

```mermaid
flowchart TD
  A1[Início ou Viagens<br/>toca em Nova viagem] --> A2[Destino<br/>digita e escolhe a cidade]
  A2 --> C{Cidade já está<br/>no banco?}
  C -- sim --> A3
  C -- não --> API[Busca na API<br/>e salva em cidades] --> A3
  A3[Datas<br/>calendário de intervalo] --> A4[Nome<br/>sugerido, editável → Criar]
  A4 --> A5[Roteiro vazio<br/>lembretes 30/7/1 dia agendados]
  A5 --> A6[Novo trecho<br/>tipo, terminais, horários, reserva, valor, data da compra]
  A6 --> G[Gasto de Passagem<br/>criado automaticamente]
  A6 --> V{Adicionar volta?}
  V -- sim --> A6b[Novo trecho<br/>origem e destino invertidos]
  V -- não --> A7
  A6b --> A7[Nova hospedagem<br/>check-in/out pré-preenchidos<br/>mostra valor por noite]
  A7 --> A8[Roteiro pronto]
  A8 -. F2 .-> D[Se amigos têm dicas:<br/>aba Dicas + notificação]
```

### B. Registrar um gasto durante a viagem — F1

Meta: **valor + 2 toques** no caso comum.

```mermaid
flowchart TD
  B1[Início em modo viagem<br/>ou aba Gastos → + Gasto] --> B2[Folha Novo gasto<br/>teclado numérico aberto]
  B2 --> B3[Digita o valor<br/>moeda padrão = real]
  B3 --> B4[Escolhe a categoria]
  B4 --> P{Passagem ou<br/>Hospedagem?}
  P -- sim --> DC[Data da compra obrigatória<br/>atalhos: hoje, 1 semana, 1 mês, outra]
  P -- não --> B5
  DC --> B5[Campos com padrão<br/>hoje · pago por você · cobre todos]
  B5 --> B6[Salvar → toast com Desfazer<br/>resumo atualizado]
```

### C. Dicas entre amigos — F2

Meta: **a dica chega sem ninguém precisar perguntar**.

```mermaid
flowchart LR
  subgraph Quem deixa a dica
    C1[Notificação no fim da viagem<br/>Como foi?] --> C2[Tela Como foi?<br/>Deixar dicas da cidade]
    C2 --> C3[Nova dica<br/>título, categoria, descrição, preço<br/>foto e mapa opcionais]
    C3 --> C4[Salvar<br/>só amigos veem]
  end
  subgraph Quem vai viajar
    R1[Cria viagem para a cidade] --> R2[App busca dicas de amigos<br/>cidade = X]
    R2 --> R3[Notificação<br/>3 amigos têm dicas]
    R3 --> R4[Aba Dicas dos amigos]
    R4 --> R5[Salvar na viagem<br/>vira Quero fazer no Roteiro]
    R5 --> R6[Depois: Fui e recomendo]
  end
  C4 -. dica disponível .-> R2
  R6 -. selo aparece para outros amigos .-> R4
```

### Fluxos secundários (detalhar depois)

- **Convidar participante** — F1: busca de usuário ou link; quem não tem conta cai na viagem depois do cadastro
- **Configurar notificações** — F1: uma chave por tipo de aviso (PRD 3.7)
- **Adicionar amigo** — F2: busca, pedido, aceite; código de convite
- **Comparar preços de um destino** — F3: da viagem ou de Meus destinos
- **Compartilhar resumo** — F3: gera o card e abre o compartilhamento do celular

---

## 3. Wireframes (descrição)

A versão desenhada está na página visual. Resumo do conteúdo de cada tela:

| # | Tela | Fase | Conteúdo principal | Observações |
|---|---|---|---|---|
| 1 | Início | F1 | Saudação; card da próxima viagem com foto, cidade, "faltam 12 dias", datas e participantes; próximos compromissos (voo, check-in); aviso de dicas (F2); próximas viagens | Sem viagens → estado vazio "Criar primeira viagem" |
| 2 | Lista de viagens | F1 | Segmentos Próximas / Em andamento / Passadas; cards com miniatura, datas, nº de pessoas e contagem; botão "+ Nova viagem"; link para arquivadas | Passadas mostram o total gasto no lugar da contagem |
| 3 | Nova viagem: destino | F1 | "Para onde você vai?"; campo de busca; resultados com cidade + estado/país; recentes; Continuar | Só cidades. Apelidos ("Floripa") precisam de tabela própria |
| 4 | Viagem: roteiro | F1 | Cabeçalho (cidade, datas, contagem, participantes); abas Roteiro / Gastos / Dicas (F2) / Sobre; linha do tempo por dia com trechos, hospedagens e dicas salvas; "+ Adicionar" | Tocar num item mostra o detalhe com botão para copiar o código da reserva |
| 5 | Novo gasto (folha) | F1 | Valor grande + seletor de moeda; conversão "≈ R$ … · PTAX de dd/mm"; chips de categoria; Data / Pagou / Cobre / Descrição com padrão; teclado numérico; Salvar | Passagem e hospedagem pedem data da compra |
| 6 | Viagem: gastos | F1 | Total, por pessoa, por pessoa/dia; barras por categoria; últimos gastos; "+ Gasto" | Tudo em real; moeda original no detalhe |
| 7 | Viagem: dicas dos amigos | F2 | "3 amigos · 8 dicas"; filtros por categoria; cards com título, preço, autor, texto, selo "Fui e recomendo", Salvar na viagem | "Evite isso" com destaque próprio |
| 8 | Destino: histórico de preços | F3 | Variação nominal e acima do IPCA; gráfico de custo por pessoa/dia por ano; tabela com passagem/pessoa, antecedência da compra, hotel/noite; viagens de amigos com gastos compartilhados | Valores sempre normalizados |

---

## 4. Decisões (fechadas em 23/11/2026, registradas no PRD v0.3)

| # | Questão | Decisão | Impacto nas telas |
|---|---|---|---|
| 1 | Papéis na viagem | Dono, editor e leitor | Convidar participante ganha escolha do papel; para o leitor, os botões "+ Adicionar", "+ Gasto" e editar ficam ocultos |
| 2 | Busca de cidades | Photon (OpenStreetMap) | Sugestões aparecem enquanto o usuário digita |
| 3 | Gasto criado pelo trecho ou hospedagem | Só é editado pelo item de origem | O detalhe do gasto mostra "Editar no trecho" ou "Editar na hospedagem" |
| 4 | Moeda padrão do gasto | Sempre real | O seletor de moeda começa em BRL |
| 5 | Arquivar × Passadas | Passada pela data; arquivar só esconde | Link "Arquivadas" no fim da lista |
| 6 | Convite para quem não tem conta | Link de convite | Botão "Compartilhar link" na folha Convidar |
| 7 | Passagem paga com milhas | Milhas + taxas | Chave "Paguei com milhas" no Novo trecho |
| 8 | Permissão de notificação | Depois da primeira viagem criada | Nova tela explicando os lembretes, entre a criação e o roteiro |
| 9 | Rodoviárias e estações | Lista inicial + texto livre | A busca de terminal oferece "Usar '<texto digitado>'" quando não encontra |
| 10 | Câmbio | PTAX mais recente até a data do gasto | Mostra "≈ R$ … · PTAX de dd/mm" |
