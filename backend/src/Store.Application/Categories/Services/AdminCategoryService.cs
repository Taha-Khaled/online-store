using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Store.Application.Categories.Requests;
using Store.Application.Categories.Responses;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Common.Slugs;
using Store.Application.Common.Validation;
using Store.Domain.Entities;
using ValidationException = Store.Application.Common.Errors.ValidationException;

namespace Store.Application.Categories.Services;

/// <summary>
/// Admin categories (spec FR-026–FR-029; research R10): one level of nesting, a slug generated from
/// the name (children prefixed with the parent's slug), rename keeps slug and parent, delete only
/// when the category has no products and no children. The unique slug index and the restrict foreign
/// keys are the safety net for concurrent requests; their failures are re-checked, never a 500.
/// </summary>
public sealed class AdminCategoryService(
    IAppDbContext db,
    IValidator<CreateCategoryRequest> createValidator,
    IValidator<RenameCategoryRequest> renameValidator,
    ILogger<AdminCategoryService> logger)
{
    public async Task<AdminCategoryResponse> CreateAsync(CreateCategoryRequest request, CancellationToken cancellationToken = default)
    {
        var trimmed = request with { Name = request.Name?.Trim() };
        await createValidator.ValidateOrThrowAsync(trimmed, cancellationToken);
        var parent = trimmed.ParentId is { } parentId ? await GetTopLevelParentAsync(parentId, cancellationToken) : null;

        var slug = parent is null ? SlugRules.FromName(trimmed.Name) : SlugRules.ForChildCategory(parent.Slug, trimmed.Name);
        if (slug.Length == 0)
        {
            throw ValidationException.ForField("name", "The name must contain at least one letter or digit.");
        }

        if (await SlugTakenAsync(slug, cancellationToken))
        {
            throw SlugAlreadyExists();
        }

        var category = Category.Create(trimmed.Name!, slug, parent);
        db.Categories.Add(category);
        await SaveWithSlugCheckAsync(slug, cancellationToken);

        logger.LogInformation("Category {CategoryId} created under {ParentId}", category.Id, category.ParentCategoryId);
        return ToResponse(category);
    }

    public async Task<AdminCategoryResponse> RenameAsync(int categoryId, RenameCategoryRequest request, CancellationToken cancellationToken = default)
    {
        var trimmed = request with { Name = request.Name?.Trim() };
        await renameValidator.ValidateOrThrowAsync(trimmed, cancellationToken);
        var category = await db.Categories.SingleOrDefaultAsync(candidate => candidate.Id == categoryId, cancellationToken)
            ?? throw CategoryNotFound();

        category.Rename(trimmed.Name!);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            // The category was deleted after it was read.
            throw CategoryNotFound();
        }

        logger.LogInformation("Category {CategoryId} renamed", categoryId);
        return ToResponse(category);
    }

    public async Task DeleteAsync(int categoryId, CancellationToken cancellationToken = default)
    {
        var category = await db.Categories.SingleOrDefaultAsync(candidate => candidate.Id == categoryId, cancellationToken)
            ?? throw CategoryNotFound();

        if (await IsInUseAsync(categoryId, cancellationToken))
        {
            throw CategoryInUse(categoryId);
        }

        db.Categories.Remove(category);
        await SaveDeleteAsync(categoryId, cancellationToken);
        logger.LogInformation("Category {CategoryId} deleted", categoryId);
    }

    /// <summary>The parent must exist and be top level (one level of nesting), else 400 on <c>parentId</c>.</summary>
    private async Task<Category> GetTopLevelParentAsync(int parentId, CancellationToken cancellationToken) =>
        await db.Categories.AsNoTracking().SingleOrDefaultAsync(category => category.Id == parentId && category.ParentCategoryId == null, cancellationToken)
        ?? throw ValidationException.ForField("parentId", "Choose an existing top-level category as the parent.");

    private async Task SaveWithSlugCheckAsync(string slug, CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            if (!await SlugTakenAsync(slug, cancellationToken))
            {
                throw;
            }

            throw SlugAlreadyExists();
        }
    }

    /// <summary>A product or child added meanwhile → 409; the category deleted meanwhile → 404; anything else is rethrown.</summary>
    private async Task SaveDeleteAsync(int categoryId, CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            if (await IsInUseAsync(categoryId, cancellationToken))
            {
                throw CategoryInUse(categoryId);
            }

            if (!await db.Categories.AnyAsync(candidate => candidate.Id == categoryId, cancellationToken))
            {
                throw CategoryNotFound();
            }

            throw;
        }
    }

    private Task<bool> SlugTakenAsync(string slug, CancellationToken cancellationToken) =>
        db.Categories.AnyAsync(category => category.Slug == slug, cancellationToken);

    private async Task<bool> IsInUseAsync(int categoryId, CancellationToken cancellationToken) =>
        await db.Products.AnyAsync(product => product.CategoryId == categoryId, cancellationToken)
        || await db.Categories.AnyAsync(category => category.ParentCategoryId == categoryId, cancellationToken);

    private ConflictException CategoryInUse(int categoryId)
    {
        logger.LogInformation("Delete of category {CategoryId} refused: it has products or subcategories", categoryId);
        return new ConflictException(ErrorCodes.CategoryInUse, "This category still has products or subcategories.");
    }

    private static ConflictException SlugAlreadyExists() =>
        new(ErrorCodes.SlugAlreadyExists, "Another category already uses this slug.");

    private static NotFoundException CategoryNotFound() => new(ErrorCodes.CategoryNotFound, "Category not found.");

    private static AdminCategoryResponse ToResponse(Category category) =>
        new(category.Id, category.Name, category.Slug, category.ParentCategoryId);
}
