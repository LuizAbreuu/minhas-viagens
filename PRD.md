# PRD — Minhas Viagens (nome provisório)

| Campo | Valor |
|---|---|
| Versão | 0.3 (decisões para iniciar a construção) |
| Data | 23/11/2026 |
| Status | Em definição |
| Tipo | Projeto pessoal |

---

## 1. Visão geral

Um app para organizar as viagens já programadas, avisar conforme a data se aproxima, registrar quanto foi gasto em cada viagem e trocar dicas de passeio entre amigos.

Os três usos principais:

1. **Agenda de viagens**: datas, destino, trechos (aeroporto ou rodoviária de saída e de chegada), hospedagens e reservas num lugar só, com lembretes automáticos.
2. **Histórico de gastos**: quanto custou cada viagem, para compartilhar com amigos e para ver quanto o preço mudou ao voltar ao mesmo destino.
3. **Dicas entre amigos**: quem já foi a um lugar deixa dicas, e quando um amigo cria uma viagem para lá, recebe essas dicas prontas.

### 1.1 Problema

- As informações da viagem ficam espalhadas por e-mails, PDFs, prints e conversas de WhatsApp.
- Ninguém lembra quanto gastou numa viagem de dois anos atrás, então não dá para saber se o preço atual está caro.
- As dicas de amigos se perdem no meio de conversas e não aparecem quando você precisa delas.

### 1.2 Objetivos

- Centralizar os dados de cada viagem e lembrar o usuário nos momentos certos.
- Criar uma base de gastos comparável entre viagens e ao longo do tempo.
- Fazer as dicas de amigos aparecerem automaticamente quando forem úteis.

### 1.3 Fora do escopo (por enquanto)

- Feed social, curtidas públicas, chat entre usuários
- Busca ou compra de passagens e hospedagens
- Integração automática com companhias aéreas, rodoviárias ou hotéis
- Roteiro gerado por IA
- Versão web (o app é só para celular)
- Dicas públicas na fase 2 (ficam para uma fase futura, junto com denúncia e moderação)
- Dicas de região (ex.: "Serra Gaúcha"). Toda dica é de uma cidade.

---

## 2. Público e personas

| Persona | Descrição | O que precisa |
|---|---|---|
| **Organizador** | Planeja as viagens do casal, da família ou do grupo | Cadastrar tudo rápido e receber lembretes |
| **Companheiro de viagem** | Viaja junto, mas não organiza | Ver os dados da viagem e adicionar gastos |
| **Amigo que dá dicas** | Já foi a vários lugares | Registrar dicas de forma simples |
| **Amigo que vai viajar** | Vai a um destino onde algum amigo já esteve | Receber as dicas sem precisar perguntar |

---

## 3. Funcionalidades

Prioridade: **P0** = MVP · **P1** = segunda fase · **P2** = depois

### 3.1 Contas e perfil — P0

- Cadastro e login com **e-mail e senha** (mínimo de 8 caracteres), sem confirmação por e-mail. Login social (Google/Apple) fica para depois.
- "Esqueci minha senha" depende de envio de e-mail (SMTP) e entra quando houver um serviço de e-mail configurado
- Perfil: nome, foto, cidade de origem
- Configuração das notificações

### 3.2 Viagens — P0

- Criar, editar, arquivar e excluir uma viagem
- Campos: nome, destino (cidade padronizada, ver 3.6), data de ida, data de volta, observações
- **Participantes**, com três papéis:
  - **Dono**: edita tudo, convida e remove participantes, muda papéis, liga o compartilhamento de gastos, arquiva e exclui
  - **Editor**: vê e edita trechos, hospedagens, gastos e observações
  - **Leitor**: só visualiza
- **Convite**: o dono escolhe o papel (editor ou leitor) e convida um usuário existente (busca por nome ou e-mail) ou gera um **link de convite**. Quem ainda não tem conta instala o app, se cadastra e cai direto na viagem.
- Lista de viagens em três grupos: **Próximas**, **Em andamento** e **Passadas**. O grupo é calculado pelas datas.
- **Arquivar** é manual e só esconde a viagem da lista (ex.: viagem cancelada). As arquivadas ficam num link próprio, e seus gastos continuam no histórico.
- **Contagem regressiva** na tela inicial ("faltam 12 dias para Buenos Aires")

### 3.3 Trechos (transporte) — P0

- Tipo: avião, ônibus, carro, trem, outro
- Origem e destino: cidade sempre; terminal opcional (aeroporto, rodoviária ou estação)
  - Aeroportos: base pública importada, com busca por nome ou código (GRU, CNF)
  - Rodoviárias e estações: lista inicial com as principais. Se não encontrar, o usuário digita o nome e o terminal é salvo para aquela cidade.
- Data e hora de saída e de chegada, **no fuso horário local** de cada ponta
- Companhia, número do voo ou da linha, código da reserva
- Valor pago e data da compra: viram um gasto de Passagem automaticamente (ver 3.5). Esse gasto **só é editado pelo trecho** ("Editar no trecho"), e excluir o trecho exclui o gasto.
- **Pago com milhas**: campos "milhas usadas" e "taxas em R$". Totais e comparações usam só as taxas, com o aviso "pago com milhas".

### 3.4 Hospedagens — P0

- Nome e endereço
- Datas de check-in e check-out
- Código da reserva e link
- Valor total e data da compra. O app calcula o **valor por noite**.
- Como no trecho, o valor vira um gasto de Hospedagem que **só é editado pela hospedagem**.

### 3.5 Gastos — P0

- Categorias: passagem, hospedagem, alimentação, transporte local, passeios, compras, outros
- Campos: descrição, valor, moeda, **data da compra**, quem pagou, quantas pessoas o gasto cobre
- Resumo da viagem: total, **total por pessoa**, por categoria e custo por dia
- Numa viagem em grupo, **todos os participantes veem todos os gastos**. Não existe gasto privado; isso mantém os totais corretos e permite a divisão de gastos (P2).
- Moeda padrão: **sempre real**. O usuário troca no seletor quando precisar.
- Conversão de moeda estrangeira para real pela **PTAX mais recente até a data do gasto** (em fim de semana, feriado ou antes da publicação das 13h, vale a do último dia útil). O gasto guarda a taxa e a data usadas e mostra "PTAX de dd/mm". O valor não é recalculado depois.

> A **data da compra** é obrigatória para passagens e hospedagens. Sem ela, a comparação de preços (3.9) perde o sentido, porque comprar com 3 meses ou com 1 semana de antecedência muda muito o valor.

### 3.6 Destinos padronizados — P0

- Ao digitar o destino, o app sugere cidades vindas do **Photon** (OpenStreetMap), que é gratuito e feito para autocomplete. O servidor público do Nominatim proíbe autocomplete. A busca fica isolada num módulo próprio, para poder trocar pelo Google Places depois se a precisão não for suficiente.
- Cada cidade guarda o **código do país** e o **fuso horário**, usados nos horários dos trechos e nos lembretes
- As cidades escolhidas são salvas na tabela `cidades` e reaproveitadas, assim a API só é chamada para cidades novas
- O banco guarda o **ID da cidade**, não só o texto digitado
- É isso que permite juntar dicas e comparar preços do mesmo lugar ("Floripa" e "Florianópolis - SC" viram a mesma cidade)

### 3.7 Notificações — P0

| Gatilho | Mensagem de exemplo |
|---|---|
| 30 dias antes | "Faltam 30 dias para Lisboa! Já viu o checklist?" |
| 7 dias antes | "Uma semana para Lisboa ✈️" |
| 1 dia antes | "Amanhã é dia! Seu voo sai às 22h10 de GRU" |
| 24–48h antes do voo | "O check-in online do seu voo já pode estar aberto" |
| Viagem criada num destino com dicas | "3 amigos têm dicas para Lisboa" (P1) |
| Fim da viagem | "Como foi? Registre os gastos e deixe dicas para seus amigos" (P1) |

O usuário pode ligar e desligar cada tipo de notificação.

A **permissão** do celular é pedida logo depois da primeira viagem criada, numa tela que explica os lembretes de 30, 7 e 1 dia. Antes disso, o app não pede.

### 3.8 Amigos e dicas de passeio — P1

**Amizades**
- Buscar usuário por nome, e-mail ou link/código de convite
- Pedido de amizade: pendente, aceito ou recusado. Também é possível desfazer a amizade.

**Dica**
- Campos: título, descrição, categoria (restaurante, passeio, praia, vida noturna, compras, "evite isso"), cidade (obrigatória), local no mapa (opcional), faixa de preço ($ a $$$$), foto (opcional), data
- Visibilidade: na fase 2, **só amigos**. Dicas públicas ficam para uma fase futura (o campo já existe no banco para não precisar migrar depois).
- A dica é sempre de **uma cidade**. O ponto no mapa é opcional e serve para localizar o lugar dentro da cidade.
- Dá para criar uma dica de duas formas: solta, ligada só a uma cidade, ou a partir de uma viagem passada

**Como as dicas chegam aos amigos**
1. O usuário cria uma viagem para a cidade X.
2. O app busca as dicas dos amigos dele com `cidade = X`.
3. A viagem ganha uma aba **"Dicas dos amigos"**, e o usuário recebe uma notificação.
4. O usuário pode **salvar a dica na viagem** (vira um item do roteiro e da lista de "quero fazer").
5. Depois de ir, pode marcar **"Fui e recomendo"**. Esse selo aparece para os outros amigos.
6. Ao terminar uma viagem, o app pergunta se ele quer deixar dicas daquela cidade. É isso que faz o conteúdo crescer.

### 3.9 Histórico e evolução de preços — P1

- Tela por destino com todas as viagens do usuário para aquela cidade, mais as viagens de amigos que tenham os gastos compartilhados (ver 3.10)
- Comparação normalizada entre viagens:
  - passagem **por pessoa**
  - hospedagem **por noite**
  - custo total **por pessoa por dia**
- Diferença entre as viagens em valor nominal e **corrigida pela inflação (IPCA)**
  - Exemplo: "Gramado 2023 → 2026: +18% nominal, +4% acima da inflação"
- Antecedência da compra mostrada junto ("comprado 45 dias antes")

### 3.10 Compartilhar o resumo da viagem — P1

- Gerar um card ou link com destino, datas, duração, total por pessoa e gasto por categoria
- **Os valores são privados por padrão.** Em cada viagem, o usuário escolhe se os amigos podem ver os gastos ("Compartilhar gastos com amigos"). Sem essa opção ligada, os amigos veem no máximo o destino, as datas e as dicas.
- Só o dono da viagem pode ligar ou desligar o compartilhamento dos gastos

### 3.11 Extras — P2

- **Checklist da viagem** (mala, documentos, reservas), com modelo padrão reutilizável
- **Anexos**: PDF do cartão de embarque, da reserva do hotel, seguro, com acesso offline
- **Divisão de gastos** entre os participantes: quem pagou e quem deve quanto
- **Mapa de lugares visitados**, com um pino por viagem passada
- **Alerta de validade do passaporte** para viagens internacionais (menos de 6 meses de validade)

---

## 4. Histórias de usuário principais

- Como organizador, quero cadastrar minha viagem com voo e hotel em poucos minutos, para ter tudo num lugar só.
- Como viajante, quero ser lembrado da viagem e do check-in, para não esquecer nada.
- Como viajante, quero registrar quanto gastei, para saber o custo real da viagem.
- Como alguém voltando a um destino, quero comparar o preço atual com o da última vez, para saber se está caro.
- Como amigo, quero deixar dicas de uma cidade onde estive, para ajudar quem for depois.
- Como alguém que vai viajar, quero ver automaticamente as dicas dos meus amigos para o destino, para não precisar perguntar a cada um.

---

## 5. Modelo de dados (rascunho)

```
usuarios        (id, nome, email, foto_url, cidade_origem_id, criado_em)
dispositivos    (id, usuario_id, expo_push_token, plataforma[ios|android], atualizado_em)
preferencias_notificacao (usuario_id, tipo, ativo boolean default true)
amizades        (id, solicitante_id, destinatario_id, status[pendente|aceita|recusada], criado_em)

cidades         (id, place_id_externo, nome, estado, pais, pais_codigo, fuso_horario,
                 lat, lng)
terminais       (id, tipo[aeroporto|rodoviaria|estacao], codigo?, nome, cidade_id,
                 origem[base|usuario], criado_por_id?)

viagens         (id, dono_id, nome, cidade_destino_id, data_ida, data_volta, observacoes,
                 arquivada boolean default false,
                 gastos_visiveis_amigos boolean default false, criado_em)
                 -- Próxima / Em andamento / Passada é calculado pelas datas, não é guardado
viagem_participantes (viagem_id, usuario_id, papel[dono|editor|leitor], entrou_em)
convites        (id, viagem_id, codigo, papel[editor|leitor], criado_por_id,
                 expira_em, usado_por_id?, usado_em?)

trechos         (id, viagem_id, tipo[aviao|onibus|carro|trem|outro],
                 origem_cidade_id, destino_cidade_id,
                 origem_terminal_id?, destino_terminal_id?,
                 partida_em timestamptz, chegada_em timestamptz,
                 companhia, numero, codigo_reserva)
hospedagens     (id, viagem_id, nome, endereco, checkin, checkout, codigo_reserva, link)

gastos          (id, viagem_id, categoria, descricao,
                 valor, moeda, cotacao?, cotacao_data?, valor_brl,
                 milhas?,                       -- se pago com milhas, valor = taxas
                 data_compra, pago_por_id, qtd_pessoas, criado_por_id,
                 trecho_id?, hospedagem_id?)    -- se preenchido, só edita pela origem

dicas           (id, autor_id, cidade_id, titulo, descricao, categoria, faixa_preco,
                 lat?, lng?, foto_url?, visibilidade[amigos|publica], criado_em)
dicas_salvas    (dica_id, viagem_id, usuario_id, status[quero_ir|fui], recomendo?)

notificacoes_agendadas (id, usuario_id, viagem_id, tipo, enviar_em, enviada)
```

**Regras de visibilidade** (no banco, com Row Level Security):
- Viagem e gastos: visíveis para todos os participantes (todos veem todos os gastos). Editar é só para dono e editor; o leitor só visualiza.
- Participantes, convites, compartilhamento de gastos, arquivar e excluir: só o dono
- Gasto com `trecho_id` ou `hospedagem_id`: não é editado nem excluído diretamente, só pelo item de origem
- Gastos de uma viagem: visíveis (só leitura) para os amigos do dono quando `gastos_visiveis_amigos = true`
- Dica `amigos`: visível para o autor e os amigos com amizade aceita
- Dica `publica`: reservada para uma fase futura; na fase 2 o app só cria dicas `amigos`

---

## 6. Requisitos não funcionais

- **Plataformas**: só celular, Android e iOS. Sem versão web.
- **Offline**: os dados das viagens próximas e os anexos ficam disponíveis sem internet (P2)
- **Privacidade**: valores e viagens são privados por padrão. Compartilhar é sempre uma escolha explícita do usuário.
- **LGPD**: o usuário pode exportar e excluir todos os seus dados
- **Desempenho**: a lista de viagens e a tela de uma viagem abrem em menos de 1 segundo com dados em cache
- **Idioma**: português (Brasil); moeda padrão: real

---

## 7. Stack sugerida

| Camada | Tecnologia | Por quê |
|---|---|---|
| App | React Native + **Expo** | Um código para Android e iOS; push notifications simples (Expo Notifications) |
| Backend | **Supabase** (Postgres, Auth, Storage, Edge Functions) | Banco relacional, que encaixa bem em amizades, consultas por cidade e comparação de preços; login pronto; RLS para a visibilidade |
| Agendamento | `pg_cron` + Edge Function | Varre `notificacoes_agendadas` e dispara os pushes |
| Lugares | **Photon** (OpenStreetMap) | Gratuito e feito para autocomplete; fica atrás de um módulo próprio para poder trocar pelo Google Places depois |
| Aeroportos | Base pública (ex.: OurAirports) importada para `terminais` | Busca por código ou nome sem custo de API |
| Rodoviárias e estações | Lista inicial montada à mão + cadastro pelo usuário | Não existe base pública confiável |
| Câmbio e IPCA | API do Banco Central (PTAX e séries SGS) | Gratuita e oficial |

---

## 8. Roadmap

| Fase | Entregas |
|---|---|
| **1 — MVP** | Login, viagens, trechos, hospedagens, gastos, destinos padronizados, notificações de contagem regressiva |
| **2 — Social** | Amigos, dicas por cidade, aba "Dicas dos amigos", notificação de dicas, convite pós-viagem |
| **3 — Histórico** | Evolução de preços por destino, correção pelo IPCA, card de resumo para compartilhar |
| **4 — Extras** | Checklist, anexos offline, divisão de gastos, mapa de visitados, alerta de passaporte |

---

## 9. Métricas de sucesso

Como é um projeto pessoal, as métricas são simples:

- Toda viagem do grupo cadastrada no app (em vez de ficar espalhada)
- % de viagens passadas com gastos registrados
- Número de dicas criadas por usuário ativo
- % de viagens novas que recebem pelo menos 1 dica de amigo
- Dicas salvas e marcadas como "Fui e recomendo"

---

## 10. Decisões tomadas (18/11/2026)

| Questão | Decisão |
|---|---|
| Amigos podem ver os valores das viagens? | **Escolha por viagem.** Privado por padrão; o dono liga "Compartilhar gastos com amigos" em cada viagem. |
| Dicas públicas na fase 2? | **Não.** Na fase 2, só dicas para amigos. Públicas ficam para depois, com moderação. |
| Dica pode ser de uma região? | **Não.** Toda dica é de uma cidade, com ponto no mapa opcional. |
| Gastos em grupo | **Todos os participantes veem todos os gastos.** Sem gasto privado. |
| API de lugares | **Nominatim (OpenStreetMap)**, gratuito, isolado num módulo para poder trocar depois. |
| Plataformas | **Só celular** (Android e iOS, com Expo). Sem versão web. |

### Decisões de 23/11/2026

| Questão | Decisão |
|---|---|
| Papéis na viagem | **Dono, editor e leitor.** O dono escolhe o papel ao convidar. |
| Gasto criado pelo trecho ou hospedagem | **Só é editado pelo item de origem.** Uma única fonte de verdade. |
| Passagem paga com milhas | **Milhas + taxas.** Totais e comparações usam as taxas, com aviso. |
| Moeda padrão do gasto | **Sempre real.** O usuário troca no seletor. |
| Passadas × arquivadas | **Passada é calculada pela data; arquivar só esconde.** |
| Convite para quem não tem conta | **Link de convite.** Após o cadastro, a pessoa cai direto na viagem. |
| Permissão de notificação | **Depois da primeira viagem criada**, com tela explicando os lembretes. |
| Busca de cidades | **Photon** no lugar do Nominatim (que proíbe autocomplete). |
| Rodoviárias e estações | **Lista inicial + texto livre** salvo como terminal novo. |
| Câmbio | **PTAX mais recente até a data do gasto**, guardada no gasto e sem recálculo. |
| Nome provisório | **Minhas Viagens.** Identificador do pacote: `br.com.minhasviagens.app`. |

### Decisões de 27/11/2026

| Questão | Decisão |
|---|---|
| Método de login | **E-mail e senha**, no lugar do código por e-mail. O SMTP com Yahoo e Gmail não funcionou; a confirmação de e-mail fica desligada. |

### Decisões de 30/11/2026

| Questão | Decisão |
|---|---|
| Moedas sem PTAX | A API do Banco Central só publica PTAX de 10 moedas (USD, EUR, GBP, JPY, CHF, CAD, AUD, DKK, NOK, SEK). Para as outras (ARS, CLP, UYU…), ou se a API estiver fora do ar, **o usuário informa a cotação que pagou**, gravada como a do dia do gasto. |
| Total por pessoa | Soma de cada gasto dividido pelo número de pessoas que ele cobre. |

### Decisões de 01/12/2026

| Questão | Decisão |
|---|---|
| Base de aeroportos | OurAirports, só aeroportos com **voo comercial regular e código IATA** (4.008, 129 no Brasil). |
| Aeroporto × cidade | O aeroporto da base **não pertence a uma cidade** do catálogo: guarda município, país e coordenadas. A busca mostra os mais próximos da cidade escolhida (até 200 km) ou procura por código/nome no mundo todo. Assim GRU aparece para quem sai de São Paulo. |
| Aeroporto que não está na base | Continua podendo ser digitado; fica ligado à cidade, sem código. |

## 11. Questões em aberto

- [ ] Nome definitivo do app (o nome na loja pode mudar; o identificador do pacote não)
- [ ] Identidade visual: paleta, fundos, fontes e componentes
