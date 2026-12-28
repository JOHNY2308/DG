name: Sync layouts
on: workflow_dispatch
permissions:
  contents: write
jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: node scripts/sync.mjs
        env:
          METRIX_URL_TEMPLATE: ${{ secrets.METRIX_URL_TEMPLATE }}
      - run: |
          git config user.name github-actions
          git config user.email github-actions@github.com
          git add courses
          git diff --cached --quiet || (git commit -m 'Sync layouts' && git push)
