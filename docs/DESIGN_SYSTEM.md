# Sistema visual do Portal UCE

A identidade provisória apresenta o vínculo do Portal UCE com o Centro de Informática em texto. A interface usa Geist, ícones Lucide e primitivas shadcn/ui com Radix. O ícone de formatura é uma indicação genérica de contexto acadêmico. A fotografia de abertura é ilustrativa, gerada para o portal e incluída localmente como WebP.

## Tokens

Os tokens semânticos estão em `src/index.css` e são expostos por `@theme inline` ao Tailwind.

| Token                                            | Valor                           | Aplicação                                                 |
| ------------------------------------------------ | ------------------------------- | --------------------------------------------------------- |
| `--primary`                                      | `#183B56`                       | Títulos, ações principais e fundo da chamada para o mural |
| `--secondary`                                    | `#245C87`                       | Links de ação e indicadores de foco                       |
| `--accent`                                       | `#0F766E`                       | Destaques, ícones e texto sobre verde suave               |
| `--background`                                   | `#F8FAFC`                       | Fundo geral                                               |
| `--card`                                         | `#FFFFFF`                       | Superfícies, cabeçalho e rodapé                           |
| `--foreground`                                   | `#203449`                       | Texto principal                                           |
| `--muted-foreground`                             | `#475E72`                       | Texto secundário e metadados                              |
| `--border`                                       | `#DCE5ED`                       | Separadores e bordas decorativas de superfícies           |
| `--input`                                        | `#71879B`                       | Limite visível de controles de entrada                    |
| `--highlight-soft`, `--blue-soft`, `--warm-soft` | `#E4F3EE`, `#E8F0F7`, `#F8EFDF` | Fundos de ícones, estados e avisos                        |
| `--radius`, `--shadow-surface`                   | `0.625rem`, sombra suave        | Controles e superfícies com elevação discreta             |

Os pares de texto branco sobre primária e secundária têm contraste de 11,67:1 e 7,10:1. O destaque sobre o fundo geral tem 5,23:1, e sobre o verde suave tem 4,78:1. O texto secundário sobre o fundo geral tem 6,45:1.

Geist usa pesos 400 a 600 nas páginas. Títulos compactos e texto corrido com entrelinha mais aberta dão hierarquia às seções. O espaçamento segue a escala Tailwind de 4 px. `PageContainer` limita a largura a 75 rem e aplica margens internas de 20, 32 e 40 px. A hierarquia usa áreas de fundo e separadores. As sombras ficam reservadas à fotografia e a algumas superfícies.

## Componentes

| Componente                                      | Uso                                                                     |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `Header`, `Footer`                              | Identificação do portal e acesso às rotas públicas                      |
| `Navigation`, `MobileNavigation`                | Links com estado ativo e painel Radix para telas abaixo de 1024 px      |
| `PageContainer`, `PageHeader`, `SectionHeading` | Largura, espaçamento, títulos e ações de contexto                       |
| `ProjectCard`, `ProposalCard`, `StatusBadge`    | Apresentação de conteúdo e status com texto legível independente da cor |
| `EmptyState`, `LoadingState`, `ErrorState`      | Ausência de resultados, carregamento e recuperação de erro              |
| `Breadcrumbs`                                   | Caminho da página com indicação da posição atual                        |
| `SearchInput`, `FormField`                      | Busca rotulada e associação de instruções e erros ao controle           |
| `DemoNotice`                                    | Aviso junto a listagens e detalhes demonstrativos                       |

O menu móvel oferece acionador identificado, foco contido, fechamento por Escape e retorno ao acionador ao dispensar. O link “Ir para o conteúdo” permite saltar a navegação. Mudanças de rota atualizam o título da aba e levam o foco à região principal. As animações respeitam a preferência por movimento reduzido.

## Layouts e rotas

- `PublicLayout` envolve a inicial, as listagens e detalhes de projetos e propostas, o formulário de propostas, a página Sobre e a 404. Catálogo e mural consultam as projeções públicas e funcionam para visitantes.
- `AuthLayout` serve os fluxos de entrada, cadastro, confirmação, recuperação e situação da conta.
- `DashboardLayout` combina navegação lateral, painel móvel e seções específicas de cada papel. A etapa 04 monta o layout após verificar a sessão, a situação da conta e o papel. [Autenticação e rotas](./AUTHENTICATION.md)

Os estados de carregamento, erro e ausência de publicações usam os componentes do sistema visual. [Catálogo público](./CATALOG.md)

Os painéis abrem com atalhos por papel, com título, descrição e ícone para cada destino. `FormField` identifica campos obrigatórios e associa instruções e erros aos controles. A submissão, solicitação de ajustes e publicação usam um diálogo de confirmação Radix com foco inicial em Cancelar. [Auditoria visual](./UI_UX_REVIEW.md)

A galeria de materiais usa uma coluna em telas estreitas e duas a partir de `sm`. As imagens ampliadas abrem em diálogo nativo com fechamento por Escape. O editor oferece seleção de arquivo por campo rotulado ou arraste e informa o processamento sem porcentagem estimada. [Materiais](./MATERIALS.md)

## Fotografia de abertura

O arquivo `public/images/extensao-colaborativa.webp` foi criado com a ferramenta integrada de geração de imagens e convertido para WebP de 1440 × 960. A abertura reserva a proporção da imagem e identifica a cena como ilustrativa.

> Use case photorealistic-natural. Create a single wide 3:2 documentary editorial photograph for an academic extension portal. Three diverse young Brazilian university students in an informal community technology workshop, collaborating around a light wood table with open laptop, paper notes and a mug. Center right a young Black Brazilian woman with natural curly hair in a muted sage green shirt smiling while pointing at a sketch; left a young man in navy and behind a second young woman in muted ivory, engaged together. Modern but humble sunlit classroom in Northeast Brazil, high windows, subtle plants and blurred whiteboard. Natural candid expressions, warm daytime lighting, soft film grain, refined editorial photography, deep navy and green touches, genuine collaborative energy. Broad environmental framing, keep subjects comfortably inside center 80% for responsive crop. No text, university marks, brand logos, watermark, borders or collage. Illustrative scene, no specific real campus.
