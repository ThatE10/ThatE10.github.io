---
Title: Localizing Features in Parameter Space
Authors:
Ethan Nguyen^1,3
Logan Riggs^2
Thomas Dooms^3
Philipp Kreer^1
Affiliations:
1 Pivotal Research | https://www.pivotal-research.org
2 Cambridge Boston Alignment Initiative
3 Independent
Topic: Technical AI Safety
Back: Blog | https://www.pivotal-research.org/blog
Project: Representation Space Parameter Decomposition | https://www.pivotal-research.org/projects?cohort=2026-q3-ais#a-taxonomy-for-compositional-interpretability-and-hierarchical-concepts
Fellowship: Q3 2026 AI Safety Fellowship | https://www.pivotal-research.org/fellowships/ai-safety-fellowship
Published: December 3, 2026
Description: Supervised representation-space-aware parameter decomposition (sRSPD) finds the low-rank parameter component that computes an isolated behavior; subtracting it erases that behavior.
Links:
GitHub repository | https://github.com/ThatE10/rspd/tree/main
---

A longer explainer is available here for full detail: [How to one-shot language unlearning](https://thatethannguyen.com/blog/one-shot-language-unlearning/).

# Introduction

Weights control what a model does, yet no one can reshape them deliberately. Currently, we mold model behavior from the outside, through optimization objectives and reward functions. Supervised representation-space-aware parameter decomposition (sRSPD) finds the low-rank parameter component corresponding to the weights that computes an isolated behavior; subtracting it erases that behavior. Our technique is cheap: a closed-form solve with no gradient steps, it takes less than an hour on one H100 to erase Dutch from Gemma 4 31B. It is supervised: a target set and a retained set choose the behavior. It scales linearly, we isolate over 20 unique concepts from Meta's Muse-Glimmer-30B, for less than $300.

We modify every linear layer.  Take $W$ for the weights of one linear layer, $X$ for its input activations on the target distribution and $Y$ for the activations on the retained distribution. sRSPD fits a low-rank $M$ that matches $W$ on $X$ and stays near zero on $Y$, then edits the layer to $W - M$. Drag the point $x$ through the activation space to follow its behavior

```widget
isolating-component
caption: The entangled representations sRSPD targets. Drag $x$ around either space: $Wx$ is where the original weight $W$ maps it, $Mx$ is the erased component of $W$ (what the edit removes), and $W_{new}x$ is where the new weight $W_{new} = W - M$, which removes the behavior, maps it. $X$ (red) is the erased data: once it is erased, $W_{new}$ maps it to 0. $Y$ (green) is the retained data; how much of the overlap between $X$ and $Y$ goes to 0 depends on the scale of $\mu$. $Z$ is a set the edit never targets, shown to demonstrate the precision of the technique.
```

sRSPD comes from parameter decomposition, which represents weights as low-rank components tied to behavior: the idea was introduced as Attribution-based Parameter Decomposition<footnote>Dan Braun, Lucius Bushnaq, Stefan Heimersheim, Jake Mendel and Lee Sharkey (2025). [Interpretability in Parameter Space: Minimizing Mechanistic Description Length with Attribution-based Parameter Decomposition](https://arxiv.org/abs/2501.14926). arXiv:2501.14926.</footnote> and made scalable by Stochastic Parameter Decomposition<footnote>Lucius Bushnaq, Dan Braun and Lee Sharkey (2025). [Stochastic Parameter Decomposition](https://arxiv.org/abs/2506.20790). arXiv:2506.20790.</footnote>. sRSPD adds supervision and fits each component from the activations it acts on, which makes the fit a closed-form solve.

We evaluate Erasure as a test for localization.  If sRSPD has found the components behind a feature, subtracting the components will remove the feature and leave the retained behavior intact. Our [LessWrong explainer](https://www.lesswrong.com/posts/Rff49ZcDsSFsf8JXP) compares sRSPD with other state of the art erasure methods.

We take a fully functional model, Muse-Glimmer-30B, and modify it to completely forget a wide variety of concepts and tasks. In the demo below, we showcase 20 unique erasure knobs. Play with the live chat interface, running for a limited time, to see what happens when Glimmer can no longer speak English or know what love is.

```demo
capability-console
title: Live demo
caption: Meta's Muse-Glimmer-30B modified with 20 different knobs. Pick a task, then click the cloud and lower a knob to see how the model's answer and its test results change. We tried to keep the knobs from intersecting with each other. The model weight adapters are available on [Hugging Face](https://huggingface.co/thate10/muse-glimmer-30b-srspd-knobs).
```

# Low-rank data needs only a low-rank edit

Data has structure, so the weights that act on it do too; this is the Manifold Representation Hypothesis<footnote>Joshua Engels, Eric J. Michaud, Isaac Liao, Wes Gurnee, and Max Tegmark (2024). [Not All Language Model Features Are One-Dimensionally Linear](https://arxiv.org/abs/2405.14860). arXiv:2405.14860.</footnote>. If the activations $X$ have low rank, so does $WX$, whatever the rank of $W$:

$$
\operatorname{rank}(WX) \le \min(\operatorname{rank}(W), \operatorname{rank}(X))
$$

A low-rank matrix $M$ can therefore reproduce everything $W$ does to $X$.

Concept erasure removes one concept and keeps the rest. It assumes the target set spans a subspace the retained set does not, so the edit should act only on the part of $X$ that lies outside $Y$. sRSPD finds that part with one objective:

$$
\min_{M}\; \underbrace{\lVert WX - MX \rVert_F^2}_{\text{target reconstruction}} \;+\; \underbrace{\mu \lVert MY \rVert_F^2}_{\text{retained-set suppression}} \;+\; \underbrace{\lambda \operatorname{rank}(M)}_{\text{component complexity}}
$$

$M$ matches $W$ on $X$, stays near zero on $Y$, and keeps low rank. The edited weights are

$$
W_{\text{new}} = W - M
$$

The solve takes one pass over the activations and no gradient steps. On one H100, a five-value sweep of μ on Gemma-4 31B cost $4.25, less than one benchmark evaluation of the edited model.

This is part one of three: part two the unsupervised technique and part three our evaluations on RL. To try sRSPD now, install the package:

```bash
pip install rspd
```

To follow the work, see our [GitHub repository](https://github.com/ThatE10/rspd/tree/main) and [Twitter](https://x.com/thatethannguyen).

# Acknowledgments

Special thanks to everyone who has helped me along the way and supported this research. Thank you to [Pivotal Research](https://www.pivotal-research.org) for providing fiscal sponsorship and the compute necessary to perform these experiments. Thank you to Philipp for his excellent mentorship and perseverance, thank you to Thomas Dooms for pushing me to extend and scale sRSPD, and special thanks to Logan for his guidance on evaluation and next steps. Thank you to [MATS Research](https://www.matsprogram.org) for hosting me during November.
