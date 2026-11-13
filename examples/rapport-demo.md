# Rapport TokenScope

- Sessions analysées : **2**
- Commandes shell : **14**
- Sortie des commandes : **48 139** tokens avant, **4 979** après filtrage
- Économie estimée : **43 160 tokens (90 %)**

## Par famille de commandes

| Famille | Exécutions | Avant | Après | Gain |
| --- | ---: | ---: | ---: | ---: |
| Tests | 4 | 36 312 | 964 | −97 % |
| Logs | 1 | 8 686 | 3 448 | −60 % |
| Build | 4 | 2 773 | 324 | −88 % |
| Installation | 1 | 211 | 86 | −59 % |
| Git | 3 | 129 | 129 | — |
| Recherche | 1 | 28 | 28 | — |

## Commandes les plus coûteuses

| Commande | Exécutions | Avant | Après | Gain |
| --- | ---: | ---: | ---: | ---: |
| `mvn test` | 2 | 23 648 | 498 | −98 % |
| `ng test` | 2 | 12 664 | 466 | −96 % |
| `tail` | 1 | 8 686 | 3 448 | −60 % |
| `npm run build` | 1 | 1 251 | 134 | −89 % |
| `ng build` | 1 | 1 242 | 127 | −90 % |
| `gradle build` | 1 | 280 | 63 | −78 % |
| `npm install` | 1 | 211 | 86 | −59 % |
| `git status` | 2 | 72 | 72 | — |
| `git diff` | 1 | 57 | 57 | — |
| `ls` | 1 | 28 | 28 | — |

## Ce que les filtres ont masqué

| Règle | Lignes |
| --- | ---: |
| karma-progression | 426 |
| spring-log-info | 238 |
| maven-info | 126 |
| spring-bannière | 98 |
| maven-téléchargements | 96 |
| ng-chunks | 92 |
| hibernate-sql | 84 |
| pile-d-appels | 65 |
| logs-debug | 60 |
| logs-répétés | 60 |
| gradle-tâches | 13 |
| karma-info | 8 |
| npm-dépréciations | 6 |
| gradle-bruit | 4 |
| ng-progression | 4 |
| gradle-tests-ok | 3 |
| npm-bruit | 3 |

## Autres outils (non filtrés)

| Outil | Appels | Tokens |
| --- | ---: | ---: |
| Read | 2 | 1 572 |
| Grep | 1 | 37 |
| Edit | 1 | 12 |

_Estimation : 1 token ≈ 3,5 caractères._
