from fastapi import APIRouter
from typing import Annotated

router = APIRouter(prefix = "/heritagesetu", tags=["HeritageSetu"])

@router.get("/new")
def get():
    return {"hello":"bro"}

@router.get("/sahil")
def get():
    return {"hi":"not"}
