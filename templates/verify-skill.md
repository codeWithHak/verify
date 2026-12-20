---
name: verify-REPO
description: Run REPO_NAME for real and prove a change works. Use before saying a change to WHAT_IT_COVERS is done.
---

# Verify REPO_NAME

<!-- verify-setup writes this skill for the repo. Shape from pstack's create-verification-skill.
     Keep every section; write "not possible here, because ..." rather than leaving one out. -->

What runs, what is played by a stand-in, and who the made-up person is. No real data or account.

## Launch

The one command that starts the thing and runs every journey, and the one that runs a single journey.

## Doctor

Read-only checks to run first when anything looks off: versions, ports, env, the stand-ins.

## Drive

How to write a new journey: where it goes, the file to copy, how to find things the way a person does, how to
wait for what a person sees (never a fixed time), how a call with no stand-in answer shows up and fails.

## Evidence

A proof is the command, its result line, and what the person saw (a screenshot or the response).

## Cleanup

What to stop or delete after a run.

## Feature map

| Feature | Journey | What it proves | What it cannot show |
| --- | --- | --- | --- |
