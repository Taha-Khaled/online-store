using Microsoft.EntityFrameworkCore;
using Store.Application.Common;
using Store.Application.Lookups.Responses;

namespace Store.Application.Lookups.Services;

/// <summary>
/// Colors, sizes and the category tree with ids for admin forms (spec FR-003, research R10):
/// colors by name, sizes by display order, categories and their children by name.
/// </summary>
public sealed class AdminLookupService(IAppDbContext db)
{
    public async Task<LookupsResponse> GetAsync(CancellationToken cancellationToken = default)
    {
        var colors = await db.Colors
            .AsNoTracking()
            .OrderBy(color => color.Name)
            .Select(color => new LookupColorResponse(color.Id, color.Name, color.HexCode))
            .ToListAsync(cancellationToken);

        var sizes = await db.Sizes
            .AsNoTracking()
            .OrderBy(size => size.DisplayOrder)
            .Select(size => new LookupSizeResponse(size.Id, size.Name, size.DisplayOrder))
            .ToListAsync(cancellationToken);

        var categories = await db.Categories
            .AsNoTracking()
            .Where(category => category.ParentCategoryId == null)
            .OrderBy(category => category.Name)
            .Select(category => new LookupCategoryResponse(
                category.Id,
                category.Name,
                category.Slug,
                category.ChildCategories
                    .OrderBy(child => child.Name)
                    .Select(child => new LookupCategoryChildResponse(child.Id, child.Name, child.Slug))
                    .ToList()))
            .ToListAsync(cancellationToken);

        return new LookupsResponse(colors, sizes, categories);
    }
}
