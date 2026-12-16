# Roteiro do vídeo (cerca de 5 minutos)
1. **Contexto:** "O FaparCampo registra pontos de vegetação em campo e os compara com o FAPAR, a fração da radiação fotossintética absorvida pela vegetação, medida por satélite."
2. **Arquitetura:** mostrar o esquema App (Expo) → API (Express) → SQLite, e API → ORNL DAAC. Mostrar as pastas.
3. **Telas:** lista, cadastro/edição e detalhes. Navegar entre elas.
4. **Demonstração:**
   - Definir a posição no emulador
   - Cadastrar um ponto, capturar o GPS e tirar a foto (mostrar as permissões e a notificação)
   - Consultar o FAPAR
   - Editar o ponto
   - Filtrar por nome, cobertura e FAPAR mínimo
   - Parar o backend, voltar à lista (digitar e apagar um filtro) e mostrar os dados salvos no aparelho
5. **Encerramento:** limitações e próximos passos (versão desktop, TCC).
